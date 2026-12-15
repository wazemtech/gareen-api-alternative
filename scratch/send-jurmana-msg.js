const fetch = globalThis.fetch || require("node-fetch");

async function main() {
  const token = process.env.GAREEN_TEST_API_KEY || 'YOUR_API_KEY';
  const url = `http://127.0.0.1:3001/waInstanceYOUR_INSTANCE_ID/sendButtons/${token}`;
  const recipient = process.env.GAREEN_TEST_CHAT_ID || 'YOUR_PHONE_NUMBER@s.whatsapp.net';

  const payload = {
    chatId: recipient,
    message: "Aj aap ne achi nahi ki, is par jurmana parta hai. Hai na?",
    footer: "Jurmana Notice ⚖️",
    buttons: [
      {
        buttonId: "btn_yes_1",
        buttonText: "Yes"
      },
      {
        buttonId: "btn_yes_2",
        buttonText: "Yes"
      }
    ]
  };

  console.log("Sending interactive button message to:", recipient);
  console.log("Payload:", JSON.stringify(payload, null, 2));

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  const data = await res.json();
  console.log("HTTP Status Code:", res.status);
  console.log("Response:", JSON.stringify(data, null, 2));
}

main().catch(console.error);
