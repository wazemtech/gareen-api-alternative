async function main() {
  const token = process.env.GAREEN_TEST_API_KEY || 'YOUR_API_KEY';
  const url = `http://127.0.0.1:3001/waInstanceYOUR_INSTANCE_ID/sendButtons/${token}`;
  const recipient = process.env.GAREEN_TEST_CHAT_ID || 'YOUR_PHONE_NUMBER@s.whatsapp.net';

  const payload = {
    chatId: recipient,
    message: "5TB Cloud storage aur AI features successfully transfer ho gaye hain. Lekin system audit mein \"Waseem Bhai ki Treat\" pending show ho rahi hai.\n\nSettlement method chunein: 👇",
    footer: "System Audit Bot 🤖",
    buttons: [
      {
        buttonId: "btn_treat_done",
        buttonText: "🍗 Shaam ko heavy treat done"
      },
      {
        buttonId: "btn_treat_custom",
        buttonText: "😋 Jo Waseem bhai bolein wohi khilaoonga"
      }
    ]
  };

  console.log("Sending treat button payload to:", url);
  console.log("Recipient:", recipient);

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  const data = await res.json();
  console.log("Status Code:", res.status);
  console.log("Response:", JSON.stringify(data, null, 2));
}

main().catch(console.error);
