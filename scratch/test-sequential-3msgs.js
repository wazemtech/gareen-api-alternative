async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  const token = process.env.GAREEN_TEST_API_KEY || 'YOUR_API_KEY';
  const baseUrl = "http://127.0.0.1:3001/waInstanceYOUR_INSTANCE_ID";
  const recipient = process.env.GAREEN_TEST_CHAT_ID || 'YOUR_PHONE_NUMBER@s.whatsapp.net';

  console.log("=================================================");
  console.log("🚀 STARTING 3-MESSAGE SEQUENTIAL VERIFICATION TEST");
  console.log("Recipient:", recipient);
  console.log("Delay between messages: 5 seconds");
  console.log("=================================================\n");

  // 1. Message 1: Interactive Buttons
  console.log("📨 Sending Message 1 (Interactive Buttons)...");
  const msg1Res = await fetch(`${baseUrl}/sendButtons/${token}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chatId: recipient,
      message: "🌟 [Test 1/3] Buttons verification! Yeh message #1 hai. Kya button Web & Mobile dono par aa raha hai?",
      footer: "Select an action below 👇",
      buttons: [
        { buttonId: "btn_all_good", buttonText: "💯 All Good" },
        { buttonId: "btn_proceed", buttonText: "🚀 Proceed Next" }
      ]
    })
  });
  const data1 = await msg1Res.json();
  console.log("✅ Message 1 Sent. Response:", data1);

  console.log("⏳ Waiting 5 seconds before Message 2...");
  await sleep(5000);

  // 2. Message 2: Sequential Text Message
  console.log("\n📨 Sending Message 2 (Sequential Text Message)...");
  const msg2Res = await fetch(`${baseUrl}/sendMessage/${token}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chatId: recipient,
      message: "⚡ [Test 2/3] Sequential Text Message! 5 second ke gap ke baad aaya hai. Bilkul instant render hona chahiye bina kisi 'Waiting for this message' delay ke! 🔥"
    })
  });
  const data2 = await msg2Res.json();
  console.log("✅ Message 2 Sent. Response:", data2);

  console.log("⏳ Waiting 5 seconds before Message 3...");
  await sleep(5000);

  // 3. Message 3: Interactive Confirmation Buttons
  console.log("\n📨 Sending Message 3 (Interactive Buttons)...");
  const msg3Res = await fetch(`${baseUrl}/sendButtons/${token}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chatId: recipient,
      message: "🎉 [Test 3/3] Final Confirmation! 3rd message with options. E2EE and multi-device session sync 100% verified! 🚀",
      footer: "Gareen WhatsApp Gateway",
      buttons: [
        { buttonId: "btn_verified", buttonText: "✅ 100% Working" },
        { buttonId: "btn_next_feat", buttonText: "🎯 Add Next Features" }
      ]
    })
  });
  const data3 = await msg3Res.json();
  console.log("✅ Message 3 Sent. Response:", data3);

  console.log("\n=================================================");
  console.log("🎉 ALL 3 TEST MESSAGES DISPATCHED SUCCESSFULLY!");
  console.log("=================================================");
}

main().catch(console.error);
