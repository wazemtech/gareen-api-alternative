import { z } from 'zod';

export const RegisterUserSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});
export type RegisterUserInput = z.infer<typeof RegisterUserSchema>;

export const LoginUserSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});
export type LoginUserInput = z.infer<typeof LoginUserSchema>;

export const CreateInstanceSchema = z.object({
  name: z.string().min(2, 'Instance name must be at least 2 characters').max(50),
  webhookUrl: z.string().url('Invalid webhook URL').optional().or(z.literal('')),
  webhookSecret: z.string().min(8).optional(),
  proxyUrl: z.string().optional().or(z.literal('')).nullable(),
  connectionType: z.enum(['BAILEYS', 'META_CLOUD']).optional().default('BAILEYS'),
});
export type CreateInstanceInput = z.infer<typeof CreateInstanceSchema>;

export const UpdateInstanceSchema = z.object({
  name: z.string().min(2).max(50).optional(),
  webhookUrl: z.string().url().optional().or(z.literal('')),
  webhookSecret: z.string().min(8).optional(),
  proxyUrl: z.string().optional().or(z.literal('')).nullable(),
});
export type UpdateInstanceInput = z.infer<typeof UpdateInstanceSchema>;

export const SendTextMessageSchema = z.object({
  to: z.string().min(7, 'Recipient phone number or JID is required'),
  text: z.string().min(1, 'Message text is required'),
  mentions: z.array(z.string()).optional(),
  replyToMessageId: z.string().optional(),
});
export type SendTextMessageInput = z.infer<typeof SendTextMessageSchema>;

export const SendMediaMessageSchema = z.object({
  to: z.string().min(7, 'Recipient phone number or JID is required'),
  type: z.enum(['IMAGE', 'VIDEO', 'AUDIO', 'DOCUMENT', 'STICKER']),
  mediaUrl: z.string().url('Media URL must be a valid accessible URL'),
  caption: z.string().optional(),
  fileName: z.string().optional(),
  mimetype: z.string().optional(),
});
export type SendMediaMessageInput = z.infer<typeof SendMediaMessageSchema>;

export const CreateApiKeySchema = z.object({
  name: z.string().min(2, 'Key name must be at least 2 characters'),
  scopes: z.array(z.enum(['all', 'messages:send', 'messages:read', 'instances:manage', 'webhooks:manage'])).min(1),
  expiresInDays: z.number().int().positive().optional(),
});
export type CreateApiKeyInput = z.infer<typeof CreateApiKeySchema>;

export const CheckWhatsAppSchema = z.object({
  phoneNumber: z.string().optional(),
  phoneNumbers: z.array(z.string()).optional(),
  getProfilePic: z.boolean().optional().default(false),
  instanceId: z.string().uuid().optional(),
}).refine(data => Boolean(data.phoneNumber || (data.phoneNumbers && data.phoneNumbers.length > 0)), {
  message: 'Either "phoneNumber" or "phoneNumbers" must be provided',
});
export type CheckWhatsAppInput = z.infer<typeof CheckWhatsAppSchema>;

export const SendFileByUrlSchema = z.object({
  to: z.string().min(7, 'Recipient phone number or JID is required'),
  urlFile: z.string().min(1, 'File URL or path is required').optional(),
  url: z.string().min(1, 'File URL or path is required').optional(),
  fileName: z.string().optional(),
  caption: z.string().optional(),
  instanceId: z.string().uuid().optional(),
}).refine(data => Boolean(data.urlFile || data.url), {
  message: 'Either "urlFile" or "url" must be provided',
});
export type SendFileByUrlInput = z.infer<typeof SendFileByUrlSchema>;

export const SendVoiceSchema = z.object({
  to: z.string().min(7, 'Recipient phone number or JID is required'),
  urlFile: z.string().min(1, 'Audio URL or path is required').optional(),
  url: z.string().min(1, 'Audio URL or path is required').optional(),
  instanceId: z.string().uuid().optional(),
}).refine(data => Boolean(data.urlFile || data.url), {
  message: 'Either "urlFile" or "url" must be provided',
});
export type SendVoiceInput = z.infer<typeof SendVoiceSchema>;

export const SendPreuploadedMediaSchema = z.object({
  to: z.string().min(7, 'Recipient phone number or JID is required'),
  mediaId: z.string().min(3, 'mediaId is required'),
  caption: z.string().optional(),
  instanceId: z.string().uuid().optional(),
});
export type SendPreuploadedMediaInput = z.infer<typeof SendPreuploadedMediaSchema>;

export const SendInteractiveButtonsSchema = z.object({
  to: z.string().min(7, 'Recipient phone number or JID is required'),
  body: z.string().min(1, 'body text is required'),
  footer: z.string().optional(),
  header: z.string().optional(),
  instanceId: z.string().uuid().optional(),
  buttons: z
    .array(
      z.object({
        buttonId: z.string().min(1, 'buttonId is required'),
        buttonText: z.string().min(1, 'buttonText is required').max(25, 'Button text max 25 characters'),
      })
    )
    .min(1, 'At least 1 button is required')
    .max(3, 'Max 3 buttons allowed by WhatsApp protocol'),
});
export type SendInteractiveButtonsInput = z.infer<typeof SendInteractiveButtonsSchema>;

export const SendCtaButtonsSchema = z.object({
  to: z.string().min(7, 'Recipient phone number or JID is required'),
  body: z.string().min(1, 'body text is required'),
  footer: z.string().optional(),
  header: z.string().optional(),
  instanceId: z.string().uuid().optional(),
  actions: z
    .array(
      z.object({
        type: z.enum(['url', 'call', 'copy']),
        displayText: z.string().min(1, 'displayText is required').max(25, 'Display text max 25 characters'),
        url: z.string().optional(),
        phoneNumber: z.string().optional(),
        copyCode: z.string().optional(),
      })
    )
    .min(1, 'At least 1 action is required')
    .max(3, 'Max 3 actions allowed'),
});
export type SendCtaButtonsInput = z.infer<typeof SendCtaButtonsSchema>;

export const SendInteractiveListSchema = z.object({
  to: z.string().min(7, 'Recipient phone number or JID is required'),
  title: z.string().min(1, 'title is required'),
  body: z.string().min(1, 'body text is required'),
  footer: z.string().optional(),
  buttonText: z.string().min(1, 'buttonText is required').max(25, 'Menu button text max 25 characters'),
  instanceId: z.string().uuid().optional(),
  sections: z
    .array(
      z.object({
        title: z.string().min(1, 'Section title is required'),
        rows: z
          .array(
            z.object({
              rowId: z.string().optional(),
              id: z.string().optional(),
              title: z.string().min(1, 'Row title is required').max(25, 'Row title max 25 characters'),
              description: z.string().optional(),
            })
              .transform((r) => ({
                rowId: r.rowId || r.id || 'row_' + Math.random().toString(36).substring(2, 8),
                title: r.title,
                description: r.description,
              }))
          )
          .min(1, 'Section must contain at least 1 row'),
      })
    )
    .min(1, 'At least 1 section is required'),
});
export type SendInteractiveListInput = z.infer<typeof SendInteractiveListSchema>;

// Group Management Schemas
export const CreateGroupSchema = z.object({
  groupName: z.string().min(1, 'Group name is required').max(100, 'Max 100 characters'),
  chatIds: z.array(z.string().min(1)).min(1, 'At least 1 participant chatId is required'),
  instanceId: z.string().uuid().optional(),
});
export type CreateGroupInput = z.infer<typeof CreateGroupSchema>;

export const GetGroupDataSchema = z.object({
  groupId: z.string().min(5, 'groupId is required'),
  instanceId: z.string().uuid().optional(),
});
export type GetGroupDataInput = z.infer<typeof GetGroupDataSchema>;

export const GroupParticipantUpdateSchema = z.object({
  groupId: z.string().min(5, 'groupId is required'),
  participantChatId: z.string().optional(),
  participantChatIds: z.array(z.string()).optional(),
  chatIds: z.array(z.string()).optional(),
  instanceId: z.string().uuid().optional(),
});
export type GroupParticipantUpdateInput = z.infer<typeof GroupParticipantUpdateSchema>;

// Message Control Schemas
export const GetPairingCodeSchema = z.object({
  phoneNumber: z.string().min(8, 'Phone number is required'),
  instanceId: z.string().uuid().optional(),
});
export type GetPairingCodeInput = z.infer<typeof GetPairingCodeSchema>;

export const SendReactionSchema = z.object({
  chatId: z.string().min(5, 'chatId is required'),
  idMessage: z.string().min(1, 'idMessage is required'),
  reaction: z.string().default(''),
  instanceId: z.string().uuid().optional(),
});
export type SendReactionInput = z.infer<typeof SendReactionSchema>;

export const DeleteMessageSchema = z.object({
  chatId: z.string().min(5, 'chatId is required'),
  idMessage: z.string().min(1, 'idMessage is required'),
  instanceId: z.string().uuid().optional(),
});
export type DeleteMessageInput = z.infer<typeof DeleteMessageSchema>;

export const EditMessageSchema = z.object({
  chatId: z.string().min(5, 'chatId is required'),
  idMessage: z.string().min(1, 'idMessage is required'),
  message: z.string().min(1, 'New message text is required'),
  instanceId: z.string().uuid().optional(),
});
export type EditMessageInput = z.infer<typeof EditMessageSchema>;

export const ReadChatSchema = z.object({
  chatId: z.string().min(5, 'chatId is required'),
  idMessage: z.string().optional(),
  instanceId: z.string().uuid().optional(),
});
export type ReadChatInput = z.infer<typeof ReadChatSchema>;

// 1. Send Poll Schema
export const sendPollSchema = z.object({
  chatId: z.string().min(1).optional(),
  to: z.string().min(1).optional(),
  instanceId: z.string().optional(),
  message: z.string().min(1, 'Poll question is required'),
  options: z.array(z.union([z.string().min(1), z.object({ optionName: z.string().min(1) })])).min(2, 'At least 2 options required').max(12, 'Maximum 12 options allowed'),
  multipleAnswers: z.boolean().default(false),
}).refine(data => Boolean(data.chatId || data.to), {
  message: 'Either "chatId" or "to" is required',
});
export const SendPollSchema = sendPollSchema;
export type SendPollInput = z.infer<typeof sendPollSchema>;

// 2. Send Location Schema
export const sendLocationSchema = z.object({
  chatId: z.string().min(1).optional(),
  to: z.string().min(1).optional(),
  instanceId: z.string().optional(),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  name: z.string().optional(),
  nameLocation: z.string().optional(),
  address: z.string().optional(),
}).refine(data => Boolean(data.chatId || data.to), {
  message: 'Either "chatId" or "to" is required',
});
export const SendLocationSchema = sendLocationSchema;
export type SendLocationInput = z.infer<typeof sendLocationSchema>;

// 3. Send Contact / vCard Schema
export const sendContactSchema = z.object({
  chatId: z.string().min(1).optional(),
  to: z.string().min(1).optional(),
  instanceId: z.string().optional(),
  contact: z.object({
    phoneContact: z.union([z.string().min(5), z.number()]),
    firstName: z.string().min(1, 'First name is required'),
    lastName: z.string().optional(),
    company: z.string().optional(),
  }),
}).refine(data => Boolean(data.chatId || data.to), {
  message: 'Either "chatId" or "to" is required',
});
export const SendContactSchema = sendContactSchema;
export type SendContactInput = z.infer<typeof sendContactSchema>;

// 4. Set Profile Picture Schema
export const setProfilePictureSchema = z.object({
  url: z.string().min(1, 'A valid image URL or path is required'),
});
export const SetProfilePictureSchema = setProfilePictureSchema;
export type SetProfilePictureInput = z.infer<typeof setProfilePictureSchema>;

// 5. Set Profile Status (Bio/About) Schema
export const setProfileStatusSchema = z.object({
  status: z.string().min(1, 'Status cannot be empty').max(139, 'WhatsApp About status max length is 139 characters'),
});
export const SetProfileStatusSchema = setProfileStatusSchema;
export type SetProfileStatusInput = z.infer<typeof setProfileStatusSchema>;

// 6. Get Contact Info Schema
export const getContactInfoSchema = z.object({
  chatId: z.string().min(1, 'chatId or phone number is required'),
});
export const GetContactInfoSchema = getContactInfoSchema;
export type GetContactInfoInput = z.infer<typeof getContactInfoSchema>;

// 7. Chat Organization Schemas
export const archiveChatSchema = z.object({
  instanceId: z.string().optional(),
  chatId: z.string().min(1, 'chatId is required'),
  archive: z.boolean().optional().default(true),
});
export const ArchiveChatSchema = archiveChatSchema;
export type ArchiveChatInput = z.infer<typeof archiveChatSchema>;

export const pinChatSchema = z.object({
  instanceId: z.string().optional(),
  chatId: z.string().min(1, 'chatId is required'),
  pin: z.boolean().optional().default(true),
});
export const PinChatSchema = pinChatSchema;
export type PinChatInput = z.infer<typeof pinChatSchema>;

export const muteChatSchema = z.object({
  instanceId: z.string().optional(),
  chatId: z.string().min(1, 'chatId is required'),
  time: z.number().nullable().optional(),
});
export const MuteChatSchema = muteChatSchema;
export type MuteChatInput = z.infer<typeof muteChatSchema>;

export const clearChatSchema = z.object({
  instanceId: z.string().optional(),
  chatId: z.string().min(1, 'chatId is required'),
});
export const ClearChatSchema = clearChatSchema;
export type ClearChatInput = z.infer<typeof clearChatSchema>;

export const deleteChatSchema = z.object({
  instanceId: z.string().optional(),
  chatId: z.string().min(1, 'chatId is required'),
});
export const DeleteChatSchema = deleteChatSchema;
export type DeleteChatInput = z.infer<typeof deleteChatSchema>;



