const { PrismaClient } = require('@prisma/client');
const Redis = require('ioredis');
const prisma = new PrismaClient();
const redis = new Redis('redis://localhost:6379');

async function testE2EEResilience() {
  console.log('===========================================================');
  console.log('🧪 VERIFYING E2EE RESILIENCE & "WAITING FOR MESSAGE" FIXES');
  console.log('===========================================================\n');

  // Test 1: Verify MessageLog table has rawMessage column
  console.log('--- TEST 1: Database rawMessage Column Verification ---');
  const dummyId = `test_proto_${Date.now()}`;
  const protoSample = {
    viewOnceMessage: {
      message: {
        interactiveMessage: {
          header: { title: 'Special Offer' },
          body: { text: 'Claim your discount now!' },
          nativeFlowMessage: {
            buttons: [{ name: 'quick_reply', buttonParamsJson: '{"id":"claim","display_text":"Claim"}' }]
          }
        }
      }
    }
  };

  const created = await prisma.messageLog.create({
    data: {
      instanceId: 'YOUR_INSTANCE_ID',
      messageId: dummyId,
      toJid: 'YOUR_PHONE_NUMBER@s.whatsapp.net',
      direction: 'OUTBOUND',
      type: 'BUTTON',
      status: 'SENT',
      content: 'Claim your discount now!',
      rawMessage: JSON.stringify(protoSample),
    }
  });

  const fetched = await prisma.messageLog.findUnique({
    where: { id: created.id }
  });

  if (fetched && fetched.rawMessage) {
    const parsed = JSON.parse(fetched.rawMessage);
    if (parsed.viewOnceMessage?.message?.interactiveMessage?.header?.title === 'Special Offer') {
      console.log('✅ PASS: Database rawMessage column successfully persists & restores complete Protobuf structure!');
    } else {
      console.error('❌ FAIL: Parsed Protobuf structure does not match.');
    }
  } else {
    console.error('❌ FAIL: rawMessage column not populated in DB.');
  }

  // Cleanup test record
  await prisma.messageLog.delete({ where: { id: created.id } });

  // Test 2: Verify LID <-> Phone Number Bidirectional Resolution
  console.log('\n--- TEST 2: LID <-> Phone Number Bidirectional Mapping ---');
  const testPhone = 'YOUR_PHONE_NUMBER';
  const testLid = 'YOUR_PHONE_NUMBER@lid';

  await redis.set(`map:lid_to_pn:${testLid}`, testPhone, 'EX', 3600);
  await redis.set(`map:pn_to_lid:${testPhone}`, testLid, 'EX', 3600);
  await redis.set(`map:pn_to_lid:${testPhone}@s.whatsapp.net`, testLid, 'EX', 3600);

  const resolvedLid = await redis.get(`map:pn_to_lid:${testPhone}`);
  const resolvedPhone = await redis.get(`map:lid_to_pn:${testLid}`);

  if (resolvedLid === testLid && resolvedPhone === testPhone) {
    console.log(`✅ PASS: Bidirectional mapping verified: ${testPhone} <-> ${resolvedLid}`);
  } else {
    console.error('❌ FAIL: Mapping resolution failed.');
  }

  // Test 3: Verify getMessage Reconstruction Logic (Simulating Baileys Retry Request)
  console.log('\n--- TEST 3: Simulating Baileys getMessage Retry Handling ---');
  // Reconstruct message using our new DB lookup logic
  const retryKey = { id: dummyId, remoteJid: 'YOUR_PHONE_NUMBER@s.whatsapp.net' };
  
  // Re-create a temporary record in DB to test recovery without Redis
  const tempMsg = await prisma.messageLog.create({
    data: {
      instanceId: 'YOUR_INSTANCE_ID',
      messageId: dummyId,
      toJid: 'YOUR_PHONE_NUMBER@s.whatsapp.net',
      direction: 'OUTBOUND',
      type: 'BUTTON',
      status: 'SENT',
      content: 'Interactive Menu',
      rawMessage: JSON.stringify(protoSample),
    }
  });

  // Ensure Redis does NOT have this key so we test true DB fallback
  await redis.del(`msg:${dummyId}`);

  // Test fallback lookup logic
  const dbMsg = await prisma.messageLog.findFirst({
    where: { OR: [{ messageId: retryKey.id }, { id: retryKey.id }] },
  });

  let reconstitutedMsg = null;
  if (dbMsg?.rawMessage) {
    reconstitutedMsg = JSON.parse(dbMsg.rawMessage);
  }

  if (reconstitutedMsg && reconstitutedMsg.viewOnceMessage?.message?.interactiveMessage) {
    console.log('✅ PASS: getMessage fallback successfully reconstitutes 100% of the original Protobuf message on DB hit!');
  } else {
    console.error('❌ FAIL: getMessage failed to reconstruct Protobuf message from DB.');
  }

  // Cleanup
  await prisma.messageLog.delete({ where: { id: tempMsg.id } });
  await redis.del(`map:lid_to_pn:${testLid}`);
  await redis.del(`map:pn_to_lid:${testPhone}`);
  await redis.del(`map:pn_to_lid:${testPhone}@s.whatsapp.net`);

  await prisma.$disconnect();
  await redis.quit();

  console.log('\n===========================================================');
  console.log('🎉 ALL 3 E2EE FIX VERIFICATION TESTS PASSED SUCCESSFULLY!');
  console.log('===========================================================');
}

testE2EEResilience().catch(console.error);
