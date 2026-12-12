import { AppError } from "../../errors/AppError";
import { prisma } from "../../lib/prisma";
import { MemberScope, OrgRole } from "../../types/org";
import { MembershipGrant } from "./authorize";
import { findOrgById } from "./org.store";

export async function assignMembership(
    userId: string,
    orgId: string,
    role: OrgRole,
    scope: MemberScope = "SUBTREE",
  ){
        const org=await findOrgById(orgId);
        if(!org){
            throw new AppError(404,"Organization not found");
        }

        const existing=await prisma.membership.findFirst({
            where:{
                userId
            },
            include:{org:{select:{rootOrgId:true}}}
        })

        if(existing && existing.org.rootOrgId !== org.rootOrgId){
            throw new AppError(409,"User already belongs to the different agency!!");

        }


        return prisma.membership.create({data:{
            userId,
            orgId,
            role,
            scope
        }})
    }



    export async function findMembershipsWithPath(userId:string):
    Promise<MembershipGrant[]>
    {
        const memberships=await prisma.membership.findMany({
            where:{userId},
            include:{org:{select:{path:true,depth:true}}}
        })

        return memberships.map((m)=>({
            orgId:m.orgId,
            scope:m.scope,
            role:m.role,
            depth:m.org.depth,
            orgPath: m.org.path,
        }))
    }
