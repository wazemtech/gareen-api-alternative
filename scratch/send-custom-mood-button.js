async function main() {
  const token = process.env.GAREEN_TEST_API_KEY || 'YOUR_API_KEY';
  const url = "http://127.0.0.1:3001/waInstanceYOUR_INSTANCE_ID/sendButtons/" + token;
  const recipient = process.env.GAREEN_TEST_CHAT_ID || 'YOUR_PHONE_NUMBER@s.whatsapp.net';

  const payload = {
    chatId: recipient,
    message: "System sensors detect kar rahe hain ke madam ka mood halka sa off hai. Confirmation button dabayein: 👇",
    footer: "AI Mood Detector 🤖",
    buttons: [
      {
        buttonId: "btn_mood_off",
        buttonText: "😤 Mood off hai, tang mat karo"
      },
      {
        buttonId: "btn_treat_ready",
        buttonText: "☕ Theek hoon, treat kab de rahe ho?"
      }
    ]
  };

  console.log("Sending custom mood button message to:", recipient);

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
