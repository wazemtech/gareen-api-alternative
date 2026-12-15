async function main() {
  const token = process.env.GAREEN_TEST_API_KEY || 'YOUR_API_KEY';
  const url = `http://127.0.0.1:3001/waInstanceYOUR_INSTANCE_ID/sendMessage/${token}`;

  const payload = {
    chatId: "YOUR_PHONE_NUMBER@c.us",
    message: "✨ [Message 2 / E2EE Test]i jo button ke baad bheja gaya hai! Check karein ke yeh bina kisi 'Waiting for this message' delay ke turant render ho raha hai? 🚀"
  };

  console.log("Sending Message 2 to:", url);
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
