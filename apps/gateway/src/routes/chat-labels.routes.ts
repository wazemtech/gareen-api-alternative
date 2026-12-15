import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
const labels = z.object({ chatId: z.string().regex(/^\d+@(s\.whatsapp\.net|lid|g\.us|newsletter)$/), favourite: z.boolean(), lists: z.array(z.string().trim().min(1).max(50)).max(20) });
export const chatLabelsRoutes: FastifyPluginAsync = async fastify => {
  fastify.addHook('preHandler', fastify.authenticateAny);
  fastify.get('/:id/chat-labels', async (request,reply) => {
    const {id}=request.params as {id:string};
    if(!await fastify.prisma.instance.findFirst({where:{id,userId:request.user.id}}))return reply.code(404).send({success:false});
    const rows=await fastify.prisma.conversation.findMany({where:{instanceId:id,userId:request.user.id},select:{chatJid:true,tags:true}});
    return {success:true,data:rows.map(r=>({chatId:r.chatJid,favourite:r.tags.includes('ui:favourite'),lists:r.tags.filter(t=>t.startsWith('ui:list:')).map(t=>t.slice(8))}))};
  });
  fastify.put('/:id/chat-labels',async(request,reply)=>{
    const {id}=request.params as {id:string},parsed=labels.safeParse(request.body);if(!parsed.success)return reply.code(400).send({success:false,error:{message:parsed.error.issues[0].message}});
    if(!await fastify.prisma.instance.findFirst({where:{id,userId:request.user.id}}))return reply.code(404).send({success:false});
    const body=parsed.data;
    const result=await fastify.prisma.$transaction(async tx=>{
      const current=await tx.conversation.findUnique({where:{instanceId_chatJid:{instanceId:id,chatJid:body.chatId}}});
      const tags=[...(current?.tags||[]).filter(t=>!t.startsWith('ui:')), ...(body.favourite?['ui:favourite']:[]), ...[...new Set(body.lists)].map(name=>'ui:list:'+name)];
      return tx.conversation.upsert({where:{instanceId_chatJid:{instanceId:id,chatJid:body.chatId}},create:{instanceId:id,userId:request.user.id,chatJid:body.chatId,tags},update:{tags}});
    });
    return {success:true,data:{chatId:result.chatJid,favourite:body.favourite,lists:body.lists}};
  });
};
