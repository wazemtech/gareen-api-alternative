async function main() {
  const token = process.env.GAREEN_TEST_API_KEY || 'YOUR_API_KEY';
  const url = `http://127.0.0.1:3001/waInstanceYOUR_INSTANCE_ID/sendButtons/${token}`;
  
  const payload = {
    chatId: "YOUR_PHONE_NUMBER@c.us",
    message: "🧪 [E2EE Verification] Button message testing! Kya buttons theek se render ho rahe hain?",
    footer: "Niche button select karein 👇",
    buttons: [
      { buttonId: "btn_render_ok", buttonText: "✅ Haan bilkul theek" },
      { buttonId: "btn_send_next", buttonText: "🚀 Send Next Message" }
    ]
  };

  console.log("Sending interactive button payload to:", url);
  console.log("Recipient: YOUR_PHONE_NUMBER (YOUR_PHONE_NUMBER@c.us)");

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
