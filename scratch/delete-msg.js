async function main() {
  const url = "http://127.0.0.1:3001/waInstanceYOUR_INSTANCE_ID/deleteMessage/YOUR_API_KEY";
  
  const payload = {
    chatId: "YOUR_PHONE_NUMBER@c.us",
    idMessage: "3EB0B7449406A8E9E430F2"
  };

  console.log("Calling deleteMessage on:", url);
  console.log("Payload:", JSON.stringify(payload, null, 2));

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  const data = await res.json();
  console.log("Status:", res.status);
  console.log("Response:", JSON.stringify(data, null, 2));
}

main().catch(console.error);
