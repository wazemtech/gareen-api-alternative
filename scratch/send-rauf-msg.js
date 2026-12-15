async function main() {
  const token = process.env.GAREEN_TEST_API_KEY || 'YOUR_API_KEY';
  const url = `http://127.0.0.1:3001/waInstanceYOUR_INSTANCE_ID/sendMessage/${token}`;
  const recipient = process.env.GAREEN_TEST_CHAT_ID || 'YOUR_PHONE_NUMBER@s.whatsapp.net';

  const payload = {
    chatId: recipient,
    message: "Rauf bhai, seedhi aur simple offer hai: Agar aaj chalte hain toh payment meri taraf se hogi. Lekin agar kal ya parson program banta hai, toh phir saare ke saare paise aapne pay karne hain! Ab dekh lein kab nikalna hai"
  };

  console.log("Sending text message to:", recipient);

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
