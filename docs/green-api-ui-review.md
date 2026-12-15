# GREEN-API console UI review

Reviewed on 2026-11-08 in the user's authenticated browser session. This is a design audit, not a request to reproduce the competitor's branding, assets, page layouts or source code.

## Scope and limitations

Inspected Instances, tariff selection, the API navigation tree, SendMessage, SendFileByUpload, Chats, Balance, Purchases, Companies, the company form, Integrations, Proxy and Account settings. Checked the Instances page at a 390px viewport and restored the original viewport afterward.

The account had zero instances. Connected-instance details, credentials, pairing, actual delivery responses and populated chat history were therefore not verified. No instance was created, no message was sent, no purchase was made, and account settings were not changed. A neutral sample message was typed into the API form to verify its local preview/code generation, then cleared.

## Observed strengths

1. **Clear destinations.** Instances, API, billing, integrations and account settings have recognizable places. API methods are grouped by task, including Sending, Receiving, Journals, Queue and Contacts.
2. **Useful instance toolbar.** Creation, number search, filtering, totals, refresh and view controls are together above the list.
3. **Developer workflow on one screen.** SendMessage places instance selection and request fields alongside language examples, message preview, JSON request body and a response area. Editing the message updated the cURL example, preview and JSON. Documentation and collection links are beside the method name.
4. **Predictable controls.** Required fields, optional fields, reset/submit actions, disabled states, table headers and pagination use repeated conventions.
5. **Settings hierarchy.** User preferences, linked login methods, session actions and account deletion are grouped separately with descriptions.
6. **Readable surfaces.** Light backgrounds, ordinary borders and readable labels make work areas easy to identify. Large decorative overview banners are absent from the main workflow.
7. **Mobile instance list.** The sidebar becomes a drawer trigger; toolbar controls and creation tiles stack. The page fit 390px without document-level horizontal overflow.

## Observed weaknesses to avoid

- The Chats link returned a 404 during this review. This is an observation from this session, not a claim about every account.
- The API screen was crowded at the available desktop width: some navigation labels truncated, code scrolled horizontally, and the adjacent preview/request panels were partially clipped.
- Tariff cards used strong colored glow/shadows. These are not necessary for a clear product UI.
- Empty states vary considerably: large creation tiles, a generic No data table and the oversized 404 screen.
- The empty API example showed instance 0 and an incomplete URL. Our playground should explicitly say to select a connected instance before presenting an executable request.
- Proxy is an informational article/video screen in this console; it was not a proxy configuration form.

## Direction for our app

The next improvement should address information architecture and the integration workflow, building on the recent styling cleanup.

### Priority 1: navigation and connected account details

- Group current features under a small number of stable destinations: Overview, Connections, Developer tools, Messaging and Workspace settings.
- Give API keys, API playground, Webhooks and Logs prominent places in the developer group.
- Use an instance detail page for connection status, integration details, webhooks and settings. Keep modal dialogs for focused tasks such as QR pairing.
- Preserve the user's collapsible sidebar requirement: expanded rows include icon and label; collapsed rows show the icon once.

### Priority 2: API playground

- Choose a real connected instance, select an endpoint and enter its fields.
- Generate correct examples from those fields and the actual API base URL; use a key placeholder or explicit key selection without exposing stored secrets.
- Show request JSON and response status/body close to the form. Keep the primary request action clear.
- Put optional parameters in a separate expandable section.
- Use a responsive split layout on wide screens and stacked sections on narrow screens; avoid nested horizontal overflow.

### Priority 3: coherent screen patterns

- Use one page header pattern with a title, short description and primary action.
- Use tables/lists for records, straightforward forms for editing and cards only when they genuinely group related content.
- Standardize form labels, spacing, row heights, buttons, focus states, loading, errors and empty states.
- Maintain our existing five-color direction and distinct identity. Do not import competitor logos, illustrations, card treatments or exact layouts.
- Preserve live backend data; avoid decorative statistics or fabricated operational claims.

## References inspected

- https://console.green-api.com/instanceList
- https://console.green-api.com/instanceList/tariffs
- https://console.green-api.com/app/api/sendMessage
- https://console.green-api.com/app/api/sendFileByUpload
- https://console.green-api.com/chats
- https://console.green-api.com/balance
- https://console.green-api.com/orders
- https://console.green-api.com/companies
- https://console.green-api.com/company/add
- https://console.green-api.com/integrations
- https://console.green-api.com/proxy
- https://console.green-api.com/settings
