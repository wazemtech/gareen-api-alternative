import { proto, generateWAMessageFromContent } from '@whiskeysockets/baileys';

export interface QuickReplyButtonOption {
  buttonId: string;
  buttonText: string;
}

export interface CtaActionOption {
  type: 'url' | 'call' | 'copy';
  displayText: string;
  url?: string;
  phoneNumber?: string;
  copyCode?: string;
}

export interface ListSectionOption {
  title: string;
  rows: Array<{
    rowId: string;
    title: string;
    description?: string;
  }>;
}

export async function buildQuickReplyButtons(
  jid: string,
  userJid: string,
  body: string,
  footer?: string,
  header?: string,
  buttons?: QuickReplyButtonOption[]
) {
  const nativeButtons = (buttons || []).map((btn) => ({
    name: 'quick_reply',
    buttonParamsJson: JSON.stringify({
      display_text: btn.buttonText,
      id: btn.buttonId,
    }),
  }));

  const interactiveMessage = proto.Message.InteractiveMessage.create({
    header: header ? proto.Message.InteractiveMessage.Header.create({ title: header, hasMediaAttachment: false }) : undefined,
    body: proto.Message.InteractiveMessage.Body.create({ text: body }),
    footer: footer ? proto.Message.InteractiveMessage.Footer.create({ text: footer }) : undefined,
    nativeFlowMessage: proto.Message.InteractiveMessage.NativeFlowMessage.create({
      buttons: nativeButtons,
      messageVersion: 1,
    }),
  });

  return await generateWAMessageFromContent(
    jid,
    {
      interactiveMessage,
    },
    { userJid }
  );
}

export async function buildCtaButtons(
  jid: string,
  userJid: string,
  body: string,
  footer?: string,
  header?: string,
  actions?: CtaActionOption[]
) {
  const nativeButtons = (actions || []).map((action) => {
    if (action.type === 'url') {
      return {
        name: 'cta_url',
        buttonParamsJson: JSON.stringify({
          display_text: action.displayText,
          url: action.url || '',
          merchant_url: action.url || '',
        }),
      };
    } else if (action.type === 'call') {
      return {
        name: 'cta_call',
        buttonParamsJson: JSON.stringify({
          display_text: action.displayText,
          phone_number: action.phoneNumber || '',
        }),
      };
    } else {
      // copy
      return {
        name: 'cta_copy',
        buttonParamsJson: JSON.stringify({
          display_text: action.displayText,
          id: action.copyCode || action.displayText,
          copy_code: action.copyCode || '',
        }),
      };
    }
  });

  const interactiveMessage = proto.Message.InteractiveMessage.create({
    header: header ? proto.Message.InteractiveMessage.Header.create({ title: header, hasMediaAttachment: false }) : undefined,
    body: proto.Message.InteractiveMessage.Body.create({ text: body }),
    footer: footer ? proto.Message.InteractiveMessage.Footer.create({ text: footer }) : undefined,
    nativeFlowMessage: proto.Message.InteractiveMessage.NativeFlowMessage.create({
      buttons: nativeButtons,
      messageVersion: 1,
    }),
  });

  return await generateWAMessageFromContent(
    jid,
    {
      interactiveMessage,
    },
    { userJid }
  );
}

export async function buildSectionedList(
  jid: string,
  userJid: string,
  title: string,
  body: string,
  footer?: string,
  buttonText: string = 'Select an Option',
  sections?: ListSectionOption[]
) {
  const nativeSections = (sections || []).map((sec) => ({
    title: sec.title,
    rows: (sec.rows || []).map((row) => ({
      title: row.title,
      description: row.description || '',
      id: row.rowId,
    })),
  }));

  const nativeButtons = [
    {
      name: 'single_select',
      buttonParamsJson: JSON.stringify({
        title: buttonText,
        sections: nativeSections,
      }),
    },
  ];

  const interactiveMessage = proto.Message.InteractiveMessage.create({
    header: title ? proto.Message.InteractiveMessage.Header.create({ title, hasMediaAttachment: false }) : undefined,
    body: proto.Message.InteractiveMessage.Body.create({ text: body }),
    footer: footer ? proto.Message.InteractiveMessage.Footer.create({ text: footer }) : undefined,
    nativeFlowMessage: proto.Message.InteractiveMessage.NativeFlowMessage.create({
      buttons: nativeButtons,
      messageVersion: 1,
    }),
  });

  return await generateWAMessageFromContent(
    jid,
    {
      interactiveMessage,
    },
    { userJid }
  );
}
