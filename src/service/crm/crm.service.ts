import crypto from "node:crypto";
import { prisma } from "../../db/prisma.js";
import type { Prisma } from "@prisma/client";
import type { Lead, LeadStatus } from "../../generated/prisma/index.js";

export class CrmService {
  async fetchDocuments(profileId: string) {
    return Array.from({ length: 4 }).map((_, index) => ({
      document_id: crypto.randomUUID() as string,
      document_name: `Document ${index + 1}`,
      profile_id: profileId,
    }));
  }

  async updateLeadStatus(leadId: number, status: LeadStatus) {
    await prisma.lead.update({
      where: {
        id: leadId
      }, 
      data: {
        status
      }
    })
  }

  async createLead(data: Prisma.Args<typeof prisma.lead, "create">['data']) {
    return await prisma.lead.create({
      data
    })
  }

  async deleteLead(leadId: number) {
    await prisma.lead.delete({
      where: {
        id: leadId
      }
    })
  }
}
