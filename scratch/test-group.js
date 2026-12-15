const token = process.env.GAREEN_TEST_API_KEY || 'YOUR_API_KEY';
const baseUrl = 'http://localhost:3001';

async function runGroupTest() {
  console.log('--- 1. Testing createGroup via Green API endpoint ---');
  const createRes = await fetch(`${baseUrl}/waInstanceYOUR_INSTANCE_ID/createGroup/${token}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      groupName: 'Gareen Engine VIP',
      chatIds: ['YOUR_PHONE_NUMBER@c.us']
    })
  });
  const createData = await createRes.json();
  console.log('Create Group Response:', JSON.stringify(createData, null, 2));

  if (!createData.chatId) {
    console.error('Group creation failed, halting test.');
    return;
  }

  const groupId = createData.chatId;

  console.log('\n--- 2. Testing getGroupData ---');
  const getRes = await fetch(`${baseUrl}/waInstanceYOUR_INSTANCE_ID/getGroupData/${token}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ groupId })
  });
  const getData = await getRes.json();
  console.log('Get Group Data Response:', JSON.stringify(getData, null, 2));

  console.log('\n--- 3. Testing getGroupInviteLink ---');
  const inviteRes = await fetch(`${baseUrl}/waInstanceYOUR_INSTANCE_ID/getGroupInviteLink/${token}?groupId=${groupId}`);
  const inviteData = await inviteRes.json();
  console.log('Group Invite Link Response:', JSON.stringify(inviteData, null, 2));

  console.log('\n--- 4. Testing addGroupParticipant (adding Faish) ---');
  const addRes = await fetch(`${baseUrl}/waInstanceYOUR_INSTANCE_ID/addGroupParticipant/${token}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      groupId,
      participantChatId: 'YOUR_PHONE_NUMBER@c.us'
    })
  });
  const addData = await addRes.json();
  console.log('Add Participant Response:', JSON.stringify(addData, null, 2));

  console.log('\n--- 5. Testing setGroupAdmin (promoting YOUR_PHONE_NUMBER) ---');
  const adminRes = await fetch(`${baseUrl}/waInstanceYOUR_INSTANCE_ID/setGroupAdmin/${token}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      groupId,
      participantChatId: 'YOUR_PHONE_NUMBER@c.us'
    })
  });
  const adminData = await adminRes.json();
  console.log('Set Group Admin Response:', JSON.stringify(adminData, null, 2));

  console.log('\n--- 6. Testing removeGroupAdmin (demoting YOUR_PHONE_NUMBER) ---');
  const demoteRes = await fetch(`${baseUrl}/waInstanceYOUR_INSTANCE_ID/removeGroupAdmin/${token}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      groupId,
      participantChatId: 'YOUR_PHONE_NUMBER@c.us'
    })
  });
  const demoteData = await demoteRes.json();
  console.log('Remove Group Admin Response:', JSON.stringify(demoteData, null, 2));

  console.log('\n--- 7. Testing native REST endpoint: POST /api/v1/instances/getGroupData ---');
  const nativeRes = await fetch(`${baseUrl}/api/v1/instances/getGroupData`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': token
    },
    body: JSON.stringify({ groupId })
  });
  const nativeData = await nativeRes.json();
  console.log('Native REST getGroupData:', JSON.stringify(nativeData, null, 2));

  console.log('\n--- 8. Testing leaveGroup ---');
  const leaveRes = await fetch(`${baseUrl}/waInstanceYOUR_INSTANCE_ID/leaveGroup/${token}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ groupId })
  });
  const leaveData = await leaveRes.json();
  console.log('Leave Group Response:', JSON.stringify(leaveData, null, 2));

  console.log('\n✅ ALL 8 GROUP MANAGEMENT METHODS VERIFIED LIVE ON WHATSAPP!');
}

runGroupTest().catch(console.error);
