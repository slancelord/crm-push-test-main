import { HTTPException } from "hono/http-exception";
import { prisma } from "../../db/prisma.js";
import { UserType } from "../../generated/prisma/index.js";

interface CreateUserDto {
  fullname: string;
  email: string;
  unitNo: string;
  profileId: string;
  type: "b2c" | "b2g";
}

export class UserService {
  async createUser(data: CreateUserDto) {
    try {
      await prisma.user.create({
        data: {
          email: data.email,
          type: data.type === "b2c" ? UserType.B2C : UserType.B2G,
          fullname: data.fullname,
          lead: {
            create: {
              unitNo: data.unitNo,
              profile_id: data.profileId,
            },
          },
        },
      });
    } catch (error) {
      console.log(error);
      throw new HTTPException(500, {
        message: "Failed to create user",
      });
    }
  }
  async getUsers() {
    return await prisma.user.findMany({
      include: {
        Document: true,
        lead: true,
        reservation: true,
      },
    });
  }
}
