import { HTTPException } from "hono/http-exception";
import { prisma } from "../../db/prisma.js";
import { CrmService } from "../crm/crm.service.js";
import type { Lead, Reservation, User } from "../../generated/prisma/index.js";

interface UpdateReservationProps {
  reservationId: string;
  unitNo: string;
  status: "converted_to_sale" | "canceled" | "sold";
}

const crmService = new CrmService(); 

export class ReservationService {
  async updateReservation(data: UpdateReservationProps) {
    try {
      const user = await prisma.user.findFirst({
        where: {
          lead: {
            unitNo: data.unitNo,
          },
        },
        include: {
          lead: true
        }
      });
      if (!user) {
        throw new HTTPException(404, {
          message: "User not found",
        });
      }
      const reservation = await prisma.reservation.upsert({
        where: {
          reservation_id: data.reservationId,
        },
        create: {
          reservation_id: data.reservationId,
          unit_no: data.unitNo,
          status: data.status,
          user: {
            connect: {
              id: user.id,
            },
          },
        },
        update: {
          status: data.status,
        },
      });

      switch (data.status) {
        case "converted_to_sale":
          await this.handleConvertedToSale(user, reservation);
          break;
        case "canceled":
          await this.handleCanceled(user);
          break;
        case "sold":
          await this.handleSold(user, data.unitNo);
          break;
        default:
          throw new HTTPException(400, { message: "Invalid status" });
      }
    } catch (e) {
      console.log(e);
      if (e instanceof HTTPException) {
        throw e;
      }
      throw new HTTPException(500, {
        message: "Failed to update reservation",
      });
    }
  }

  async handleConvertedToSale(user: User & { lead: Lead | null }, reservation: Reservation) {
    if (!user.lead) {
      throw new HTTPException(404, { message: `Lead not found for user ${user.id}` });
    }

    try {
      const documents = await crmService.fetchDocuments(user.lead.profile_id);

      await Promise.all(
        documents.map((doc) =>
          prisma.document.upsert({
            where: {
              document_id: doc.document_id,
            },
            create: {
              id: crypto.randomUUID(),
              document_id: doc.document_id,
              document_name: doc.document_name,
              user_id: user.id,
              lead_id: user.lead!.id,
            },
            update: {
              document_name: doc.document_name,
              user_id: user.id,
              lead_id: user.lead!.id,
            },
          })
        )
      );

      console.log(`[INFO] Converted to sale: lead ${user.lead.id}, user ${user.id}, documents updated: ${documents.length}`);
    } catch (e) {
      throw new HTTPException(500, { message: 'Failed to convert to sale' });
    }
  }

  private async handleCanceled(user: User & { lead: Lead | null }) {
    if (!user.lead) {
      throw new HTTPException(404, { message: `Lead not found for user ${user.id}` });
    }

    try {
      if (user.type === "B2G") {
        await crmService.updateLeadStatus(user.lead.id, "CANCELED");
        console.log(`[INFO] Lead ${user.lead.id} canceled`);

      } else if (user.type === "B2C") {
        await crmService.updateLeadStatus(user.lead.id, "CANCELED");
        const lead = await crmService.createLead({
          unitNo: "",
          profile_id: user.lead.profile_id,
          status: "OPEN",
          user: {
            connect: {
              id: user.id
            }
          }
        });

        await prisma.document.updateMany({
          where: {
            lead_id: user.lead.id
          },
          data: {
            lead_id: lead.id
          }
        });

        console.log(`[INFO] Lead ${user.lead.id} canceled and new lead ${lead.id} created`);
      }
    } catch (e) {
      throw new HTTPException(500, { message: 'Failed to handle cancel' });
    }
  }

  private async handleSold(currentUser: User & { lead: Lead | null }, unitNo: string) {
    try {
      const users = await prisma.user.findMany({
        where: {
          id: { not: currentUser.id },
          lead: { unitNo: unitNo },
        },
        include: { lead: true },
      });

      const logEntries: string[] = [];

      await crmService.updateLeadStatus(currentUser.lead!.id, "CLOSED");
      logEntries.push(`Lead ${currentUser.lead!.id} closed`);
      
      for (const user of users) {
        if (!user.lead) {
          continue;
        }

        if (user.type === "B2G") {
          await crmService.updateLeadStatus(user.lead.id, "CLOSED");
          logEntries.push(`Lead ${user.lead.id} closed`);

        } else if (user.type === "B2C") {
          await crmService.deleteLead(user.lead.id);

          const newLead = await crmService.createLead({
            unitNo: "",
            profile_id: user.lead.profile_id,
            status: "OPEN",
            user: {
              connect: { id: user.id },
            },
          });

          await prisma.document.updateMany({
            where: { lead_id: user.lead.id },
            data: { lead_id: newLead.id },
          });

          logEntries.push(`Lead ${user.lead.id} deleted and new lead ${newLead.id} created`);
        }
      }

      console.log(`[INFO] Leads updated:\n${logEntries.join("\n")}`);
    } catch (e) {
      throw new HTTPException(500, { message: 'Failed to handle sold' });
    }
  }
}
