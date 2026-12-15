async function main() {
  const url = "http://127.0.0.1:3001/waInstanceYOUR_INSTANCE_ID/sendButtons/YOUR_API_KEY";
  
  const payload = {
    chatId: "YOUR_PHONE_NUMBER@c.us",
    message: "Kia aaj pizza ki treat leni chahiye Yasir se ya nahi? 🍕",
    footer: "Niche button dabayein 👇",
    buttons: [
      { buttonId: "btn_yes", buttonText: "Han! Yasir se pochte hain" },
      { buttonId: "btn_no", buttonText: "Nahi rehne do" }
    ]
  };

  console.log("Sending payload to:", url);
  console.log("Recipient: YOUR_PHONE_NUMBER");

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  const text = await res.text();
  console.log("Status:", res.status);
  console.log("Response:", text);
}

main().catch(console.error);
