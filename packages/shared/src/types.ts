export type InstanceStatus =
  | 'IDLE'
  | 'CONNECTING'
  | 'SCAN_QR'
  | 'CONNECTED'
  | 'DISCONNECTED'
  | 'LOGGED_OUT';

export type MessageDirection = 'INBOUND' | 'OUTBOUND';

export type MessageStatus =
  | 'PENDING'
  | 'QUEUED'
  | 'PROCESSING'
  | 'SENT'
  | 'DELIVERED'
  | 'READ'
  | 'FAILED';

export type MessageType =
  | 'STICKER'
  | 'TEXT'
  | 'IMAGE'
  | 'VIDEO'
  | 'AUDIO'
  | 'VOICE'
  | 'DOCUMENT'
  | 'LOCATION'
  | 'CONTACT'
  | 'BUTTON'
  | 'TEMPLATE'
  | 'POLL'
  | 'PRODUCT'
  | 'PRODUCT_LIST'
  | 'ORDER';

export type ApiKeyScope =
  | 'all'
  | 'messages:send'
  | 'messages:read'
  | 'instances:manage'
  | 'webhooks:manage';

export interface OutboundMessageJob {
  jobId?: string;
  messageId: string;
  instanceId: string;
  to: string; // Phone number or JID e.g. "923001234567" or "923001234567@s.whatsapp.net"
  chatId?: string; // Optional alias for Green API / standard compatibility
  type: MessageType;
  content: string;
  mediaUrl?: string;
  mediaBase64?: string;
  caption?: string;
  fileName?: string;
  mimetype?: string;
  ptt?: boolean;
  mediaId?: string;
  waveform?: number[];
  mentions?: string[];
  replyToMessageId?: string;
  interactiveType?: 'BUTTONS' | 'CTA' | 'LIST';
  interactiveData?: {
    header?: string;
    title?: string;
    body: string;
    footer?: string;
    buttonText?: string;
    buttons?: Array<{ buttonId: string; buttonText: string }>;
    actions?: Array<{
      type: 'url' | 'call' | 'copy';
      displayText: string;
      url?: string;
      phoneNumber?: string;
      copyCode?: string;
    }>;
    sections?: Array<{
      title: string;
      rows: Array<{
        rowId: string;
        title: string;
        description?: string;
      }>;
    }>;
  };
  pollData?: {
    name: string;
    values: string[];
    selectableCount?: number;
  };
  locationData?: {
    degreesLatitude: number;
    degreesLongitude: number;
    name?: string;
    address?: string;
  };
  contactData?: {
    phoneContact: string;
    firstName: string;
    lastName?: string;
    company?: string;
  };
  payload?: any; // Generic fallback payload
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface CampaignDispatchJob {
  campaignId: string;
}

export interface PreuploadedMediaPointer {
  mediaId: string;
  type: MessageType;
  mimetype: string;
  fileName?: string;
  fileLength?: number;
  directPath: string;
  mediaKey: string;
  fileSha256: string;
  fileEncSha256: string;
  url?: string;
  createdAt: string;
}

export interface InboundWebhookJob {
  jobId?: string;
  deliveryId?: string;
  instanceId: string;
  event: string;
  data: Record<string, unknown>;
  webhookUrl: string;
  webhookSecret?: string;
  retryCount: number;
  maxRetries: number;
  timestamp: string;
}

export interface InteractiveReplyWebhookPayload {
  event: 'message:interactive_reply';
  instanceId: string;
  sender: string;
  action: 'button_click' | 'list_select';
  selectedId: string;
  selectedText: string;
  description?: string;
  stanzaId?: string;
  timestamp: string;
}

export interface RealtimeQrPayload {
  instanceId: string;
  qrCode: string; // Base64 or raw string
  status: InstanceStatus;
  timestamp: string;
}

export interface RealtimeStatusPayload {
  instanceId: string;
  status: InstanceStatus;
  phoneNumber?: string;
  pushName?: string;
  timestamp: string;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
  meta?: {
    timestamp: string;
    requestId?: string;
    [key: string]: unknown;
  };
}

export interface WhatsAppNumberCheckResult {
  phoneNumber: string;
  existsWhatsapp: boolean;
  jid?: string | null;
  profilePicUrl?: string | null;
  cached?: boolean;
}

export interface CheckWhatsAppRpcRequest {
  requestId: string;
  instanceId: string;
  numbers: string[];
  getProfilePic?: boolean;
}

export interface CheckWhatsAppRpcResponse {
  requestId: string;
  instanceId: string;
  results: WhatsAppNumberCheckResult[];
  error?: string;
}

export type GroupAction =
  | 'GROUP_CREATE'
  | 'GROUP_METADATA'
  | 'GROUP_PARTICIPANTS'
  | 'GROUP_INVITE_CODE'
  | 'GROUP_LEAVE'
  | 'GROUP_UPDATE_NAME'
  | 'GROUP_SET_PICTURE'
  | 'GROUP_UPDATE_SETTINGS';

export interface GroupRpcRequest {
  requestId: string;
  instanceId: string;
  action: GroupAction;
  groupName?: string;
  groupId?: string;
  participants?: string[];
  updateAction?: 'add' | 'remove' | 'promote' | 'demote';
  url?: string;
  announcement?: boolean;
  locked?: boolean;
}

export interface GroupRpcResponse {
  requestId: string;
  instanceId: string;
  success: boolean;
  data?: any;
  error?: string;
}

export type MessageControlAction =
  | 'PAIRING_CODE'
  | 'SEND_REACTION'
  | 'DELETE_MESSAGE'
  | 'EDIT_MESSAGE'
  | 'READ_CHAT'
  | 'ARCHIVE_CHAT'
  | 'PIN_CHAT'
  | 'MUTE_CHAT'
  | 'CLEAR_CHAT'
  | 'DELETE_CHAT'
  | 'SEND_TYPING'
  | 'STOP_TYPING'
  | 'SET_DISAPPEARING'
  | 'FORWARD_MESSAGES';

export interface MessageControlRpcRequest {
  requestId: string;
  instanceId: string;
  action: MessageControlAction;
  phoneNumber?: string;
  chatId?: string;
  idMessage?: string;
  messages?: string[];
  reaction?: string;
  message?: string;
  fromMe?: boolean;
  participant?: string;
  archive?: boolean;
  pin?: boolean;
  time?: number | null;
  presence?: 'composing' | 'recording' | 'paused';
  ephemeralExpiration?: number;
}

export interface MessageControlRpcResponse {
  requestId: string;
  instanceId: string;
  success: boolean;
  data?: any;
  error?: string;
}

export type OperationsRpcAction =
  | 'FULL_SYNC'
  | 'NATIVE_CONTACT_ADD'
  | 'NATIVE_CONTACT_EDIT'
  | 'NATIVE_CONTACT_DELETE'
  | 'CATALOG_GET_PRODUCTS'
  | 'CATALOG_GET_COLLECTIONS'
  | 'CATALOG_CREATE_PRODUCT'
  | 'CATALOG_EDIT_PRODUCT'
  | 'CATALOG_DELETE_PRODUCT'
  | 'CATALOG_CREATE_COLLECTION'
  | 'CATALOG_EDIT_COLLECTION'
  | 'CATALOG_DELETE_COLLECTION'
  | 'CATALOG_REORDER_COLLECTIONS'
  | 'DELETE_STATUS';

export interface OperationsRpcRequest {
  requestId: string;
  instanceId: string;
  action: OperationsRpcAction;
  syncRunId?: string;
  jid?: string;
  name?: string;
  organization?: string;
  collectionId?: string;
  collectionIds?: string[];
  productIds?: string[];
  messageId?: string;
  payload?: Record<string, unknown>;
}

export interface OperationsRpcResponse {
  requestId: string;
  instanceId: string;
  success: boolean;
  data?: unknown;
  error?: string;
}

export interface PrekeyPruneResult {
  instanceId: string;
  totalPrekeysFound: number;
  deletedCount: number;
  keptCount: number;
  oldestDeletedId?: number;
  newestDeletedId?: number;
  durationMs: number;
  timestamp: string;
}

export interface SessionHealthCheckResult {
  instanceId: string;
  instanceName?: string;
  dbStatus: string;
  wsReadyState: number; // 0=CONNECTING, 1=OPEN, 2=CLOSING, 3=CLOSED, -1=NOT_LOADED
  wsStatusText: 'CONNECTING' | 'OPEN' | 'CLOSING' | 'CLOSED' | 'NOT_LOADED';
  lockOwned: boolean;
  isZombie: boolean;
  uptimeSeconds?: number;
  lastHeartbeat?: string;
}

export type ProfileRpcAction = 'SET_PROFILE_PICTURE' | 'SET_PROFILE_STATUS' | 'GET_CONTACT_INFO' | 'GET_AVATAR';

export interface ProfileRpcRequest {
  requestId: string;
  instanceId: string;
  action: ProfileRpcAction;
  url?: string;
  status?: string;
  chatId?: string;
}

export interface ProfileRpcResponse {
  requestId: string;
  instanceId: string;
  success: boolean;
  data?: any;
  error?: string;
}


