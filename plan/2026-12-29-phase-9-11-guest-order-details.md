# Phase 9.11 — Guest Order History နှင့် Order Detail

၂၀၂၆ ဒီဇင်ဘာ ၂၉ • အကောင်အထည်မဖော်မီ အစီအစဉ် • `feat/phase-9.5-courier-checkout`

Mobile `ecommerce-app@37fee30` နှင့် API `ko_min_ecommerce_api-95@f840e7b` ကို အခြေခံထားသည်။ မူလ Login User ရဲ့ အော်ဒါစာရင်းနဲ့ အသေးစိတ်စာမျက်နှာကို ဒီဇိုင်းစံအဖြစ် သုံးမယ်။ Guest အတွက် Login၊ OTP၊ အကောင့်ချိတ်ခြင်း မလိုပါ။ Dashboard၊ Website၊ DB schema၊ ငွေချေစနစ်၊ ပို့ခမူဝါဒ၊ App version နဲ့ release settings မပြောင်းပါ။

## လက်ရှိအခြေအနေနဲ့ ရည်ရွယ်ထားတဲ့ လမ်းကြောင်း

- လက်ရှိ `app/order-success.jsx` မှာ Guest က “အော်ဒါအသေးစိတ်” နှိပ်ရင် `/guest-orders` ဆီရောက်ပြီး အကျဉ်းချုပ်ကတ်ပဲ မြင်ရတယ်။ ကတ်ကနေ အသေးစိတ်ကို ဆက်သွားလို့ မရသေးပါ။
- Guest အော်ဒါတင်ပြီး အောင်မြင်တဲ့စာမျက်နှာ → “အော်ဒါအသေးစိတ်” → အခုတင်ထားတဲ့ အော်ဒါအသေးစိတ်ကို တိုက်ရိုက်ဖွင့်မယ်။ အော်ဒါအမှတ်ကို ဒီစက်မှာ သိမ်းထားကြောင်း စစ်မယ်။ မကိုက်ရင် တခြားအော်ဒါတစ်ခုကို အလိုအလျောက် မရွေးပါ။
- “ဒီစက်မှ အော်ဒါအခြေအနေ” → မူလပုံစံ အော်ဒါစာရင်း → ရွေးထားတဲ့ အော်ဒါအသေးစိတ် → Back နှိပ်ရင် အရင် filter နဲ့ စာရင်းနေရာကို ပြန်ရမယ်။
- မပြီးသေးတဲ့ ငွေချေမှု → လက်ရှိ `/payment_result` မှာ ပြန်စစ်မယ်။ Login User ရဲ့ `/order-history` → `/order-detail/[id]` လမ်းကြောင်းကို ဆက်ထားမယ်။

## 9.11.1 — Guest အော်ဒါဒေတာနဲ့ API

**Backend** • `src/routes/guest.route.js`၊ `src/services/guestAccess.js`၊ `test/`

1. လက်ရှိ `GET /api/v1/guest/orders/:reference/status` အဖြေမှာ `createdAt` နဲ့ `deliveryPaymentType` ကို ထပ်ဖြည့်မယ်။ ရှိပြီးသား field၊ status code နဲ့ payment recovery အဓိပ္ပာယ်တွေကို ထိန်းထားမယ်။ စာရင်းမှာ ပစ္စည်းအားလုံးကို ကြိုမယူပါ။ `guestResult` အပါအဝင် တခြား response တွေ မပြောင်းအောင် status route မှာပဲ ထပ်ဖြည့်မယ်။
2. ရွေးထားတဲ့ အော်ဒါအတွက် `GET /api/v1/guest/orders/:reference/detail` အသစ် ထည့်မယ်။ Status နဲ့ detail နှစ်ခုလုံးမှာ တူညီတဲ့ lookup သုံးမယ်။ လက်ရှိ Bearer tracking token၊ order ID၊ guest အမျိုးအစား၊ မဖျက်ထားခြင်းနဲ့ သက်တမ်းကို server မှာ တွဲစစ်မယ်။ လက်ရှိ ရက် ၃၀ သက်တမ်းကို ဆက်သုံးမယ်။ Checkout session အသစ် ဖွင့်ရန်မလိုပါ။
3. Token ပျောက်၊ မှား၊ သက်တမ်းကုန်၊ အော်ဒါမကိုက်၊ ဖျက်ပြီး၊ registered order ဖြစ်ရင် တူညီတဲ့ `404 UNAVAILABLE` ပဲပြန်မယ်။ `Cache-Control: no-store` ဆက်ထားမယ်။ ID တစ်ခုတည်း၊ ဖုန်းနံပါတ်တစ်ခုတည်းနဲ့ ရှာခွင့်မပေးပါ။
4. Detail အဖြေ `{ success, data }` မှာ အောက်ပါအချက်တွေကိုသာ ရွေးထုတ်မယ်။ Order document တစ်ခုလုံး၊ လက်ခံသူအမည်၊ ဖုန်း၊ လိပ်စာ၊ token၊ digest၊ ငွေလွှဲမှတ်တမ်းနဲ့ အတွင်းသုံး field တွေ မပါစေရ။

| အုပ်စု | ပြန်ပေးမယ့်အချက် |
|---|---|
| အော်ဒါ | orderId, createdAt, status, deliveryPaymentType |
| ငွေချေမှု | paymentMethod, paidAmount, finalAmount, paymentReview |
| ပစ္စည်းတစ်မျိုးစီ | name, productCode, quantity, unitPrice, isDiscounted, discountPercentage |
| စုစုပေါင်း | subTotal, discount, tax, delivery.totalWeight ရှိသလောက် |

5. အော်ဒါတင်စဉ် သိမ်းထားတဲ့ ပစ္စည်းနာမည်နဲ့ ဈေးကို သုံးမယ်။ လက်ရှိ catalog ဈေးနဲ့ ပြန်မတွက်ပါ။ လက်ကားဈေး၊ လျှော့ဈေး ထည့်ပြီးသား unitPrice ကို ထပ်မလျှော့ပါ။ ပစ္စည်းနာမည်မရှိရင် productCode နဲ့ မူလ fallback ကို သုံးမယ်။ ပို့ခကို စုစုပေါင်းထဲ ထပ်မထည့်ပါ။
6. Mobile `services/order/guest.js` ရဲ့ status စစ်ခြင်း၊ Website `server/customerAuth.ts` ရဲ့ payment recovery နဲ့ အဟောင်း client တွေက field အသစ်နှစ်ခုကြောင့် မပျက်ကြောင်း စစ်မယ်။ Dashboard endpoint နဲ့ switches မထိပါ။

**စမ်းသပ်ရန်** — သီးခြား test DB နဲ့ guest COD၊ KBZPay၊ order တစ်ခုနဲ့တစ်ခု token လဲစမ်းခြင်း၊ expired/deleted/registered၊ မှားတဲ့ ID၊ ကိုယ်ရေးအချက်အလက် မပါခြင်း၊ catalog ဈေးပြောင်း/ဖျက်ပြီးနောက် မူလငွေစာရင်း တည်မြဲခြင်း၊ status မှာ products မပါခြင်း။ API `node --test` နဲ့ `git diff --check` အောင်ရမယ်။

**အဆိုပြု commit** — `feat(api): expose receipt-scoped guest order details (9.11.1)`

## 9.11.2 — မူလ Mobile UI ကို မျှသုံးခြင်း

**Mobile** • `app/order-history.jsx`၊ `app/order-detail/[id].jsx`၊ `app/guest-orders.jsx`၊ `app/order-success.jsx`၊ `services/order/guest.js`၊ `components/GuestOrderLink.jsx`

1. ပြင်မစခင် Login User UI ကို တူညီတဲ့ emulator၊ font scale နဲ့ mock အော်ဒါတွေသုံးပြီး screenshot သိမ်းမယ်။ စာရင်း၊ ကတ်၊ စာမျက်နှာခေါင်းစီး၊ ပစ္စည်းတစ်ကြောင်း၊ အကျဉ်းချုပ်နဲ့ loading/empty/error ကို မူလ JSX နဲ့ styles အတိုင်း shared component တွေအဖြစ် ခွဲမယ်။ ဒေတာရယူခြင်း၊ Login guards၊ Reorder နဲ့ payment actions ကို သက်ဆိုင်ရာ route ဆီမှာပဲ ထားမယ်။
2. `/guest-orders` ကို ဆက်သုံးမယ်။ Guest စာရင်းက ဒီစက်ရဲ့ SecureStore receipt ID တွေကိုပဲ ဖတ်မယ်။ တူညီတဲ့ ID ထပ်မခေါ်ဘဲ status request အရေအတွက်ကို တစ်ပြိုင်နက် ကန့်သတ်မယ်။ တစ်ခုမရလည်း အခြားကတ်တွေ ပြရမယ်။ မြင်ရတဲ့စာရင်းကို ပြန်ဆွဲပြီး refresh လုပ်နိုင်မယ်။
3. `/guest-order-detail/[id]` မှာ SecureStore ထဲက သက်ဆိုင်ရာ receipt ကိုဖတ်ပြီး token ကို request header မှာပဲ ပို့မယ်။ URL၊ log၊ cache key ထဲ မထည့်ပါ။ လက်ရှိ guest session၊ order ID၊ payment method နဲ့ expected total ကို request မတိုင်ခင်နဲ့ response ပြန်လာချိန်မှာ သက်ဆိုင်သလို စစ်မယ်။ မကိုက်ရင် အသေးစိတ် မပြပါ။
4. `utils/orderDetail.mjs` ရဲ့ `lineAmount`၊ `orderSummary` နဲ့ မူလ fallback တွေ ပြန်သုံးမယ်။ စုစုပေါင်းနဲ့ ပစ္စည်းစာရင်း မကိုက်ရင် မူလအတိုင်း မသေချာတဲ့ တစ်ကြောင်းချင်းငွေကို ဖျောက်ပြီး server က မှတ်တမ်းတင်ထားတဲ့ ငွေကိုပဲ ပြမယ်။
5. Header မှာ `showBackButton` သုံးမယ်။ Header back နဲ့ Android back ကို တူညီအောင် စစ်မယ်။ Success ကနေ တိုက်ရိုက်ဖွင့်တဲ့အခါ Back က Guest စာရင်းဆီ ပြန်ရမယ်။ ယခင် checkout submit သို့မဟုတ် payment စာမျက်နှာကို ပြန်မဖွင့်ပါ။ တိုက်ရိုက် link နဲ့ ဝင်လို့ stack မရှိရင် စာရင်း၊ အဲဒီကနေ Cart ဆီ ပြန်နိုင်မယ်။

| နေရာ | မူလပုံစံအတိုင်း ဆက်ထားမယ့်အချက် |
|---|---|
| စာရင်း | “အော်ဒါ အနှစ်ချုပ်”၊ အားလုံးနဲ့ status ၅ မျိုး၊ bag icon၊ ရက်စွဲ၊ ပို့ခအသိပေးစာ၊ status၊ “အော်ဒါ အသေးစိတ်” ခလုတ် |
| အသေးစိတ် | ရက်စွဲ၊ အော်ဒါအခြေအနေ၊ အော်ဒါအမှတ်၊ ငွေချေနည်း၊ သက်ဆိုင်ရာ KBZPay အခြေအနေ |
| ဝယ်ယူထားသော ပစ္စည်းများ | အမည်၊ အရေအတွက်၊ သက်ဆိုင်ရာလျှော့နှုန်းနဲ့ တစ်ကြောင်းစာကျသင့်ငွေ။ မူလ UI မှာ ပုံမပါလို့ Product Image အသစ်မထည့်ပါ |
| အော်ဒါ အကျဉ်းချုပ် | ပစ္စည်းဖိုး၊ CourierNotice၊ ဆိုင်သို့ ပေးပြီးငွေ၊ သက်ဆိုင်ရာ အလေးချိန်/အခွန်/လျှော့ငွေနဲ့ စုစုပေါင်း |
| ပုံစံ | မူလ font၊ အရောင်၊ spacing၊ rounded card၊ ခလုတ်နဲ့ MMK format |

**Guest သီးသန့် လုပ်ဆောင်ချက်များ** — Guest Reorder အသစ် မထည့်ပါ။ Login User ရဲ့ success-only Reorder မပြောင်းပါ။ “ဒီစက်မှ ဖယ်မယ်” ကို Guest အသေးစိတ်အောက်ဆုံးမှာ သီးသန့်ထားပြီး အတည်ပြုမှ local receipt ကို ဖယ်မယ်။ မရနိုင်တော့တဲ့ receipt ကိုလည်း error view ကနေ ဖယ်နိုင်မယ်။ Server အော်ဒါမပယ်ပါ။ မပြီးသေးတဲ့ payment recovery နဲ့ချိတ်ထားရင် မဖယ်နိုင်အောင် UI နဲ့ service နှစ်ခုလုံးက စစ်မယ်။

**စမ်းသပ်ရန်** — မူလ screenshot တွေနဲ့ နှိုင်းယှဉ်မယ်။ Filter ၆ ခု၊ ကတ်နှိပ်ခြင်း၊ အော်ဒါများစွာရှိချိန် မှန်ကန်တဲ့ ID ဖွင့်ခြင်း၊ Back၊ refresh၊ receipt ဖယ်ခြင်း၊ ရှည်တဲ့စာနဲ့ ဈေးဂဏန်းကြီးတွေ စစ်မယ်။ Mobile `node --test`၊ `npx tsc --noEmit`၊ `git diff --check` အောင်ရမယ်။

**အဆိုပြု commit** — `feat(app): reuse original order history and detail UI for guests (9.11.2)`

## 9.11.3 — အစမှအဆုံး စမ်းသပ်ခြင်းနဲ့ တွေ့ရှိချက်ပြင်ခြင်း

Mock API၊ သီးခြား test DB နဲ့ Android emulator သုံးမယ်။ တကယ့် customer account၊ OTP၊ အော်ဒါ၊ ငွေလွှဲမှု မသုံးပါ။

| စမ်းသပ်ချက် | အောင်မြင်ရမယ့်ရလဒ် |
|---|---|
| Guest COD pending → confirmed → on-delivery → success / cancelled | Filter နဲ့ အသေးစိတ် status တူမယ်။ COD အော်ဒါလက်ခံတာကို ငွေချေပြီးလို့ မသတ်မှတ်ပါ |
| KBZPay pending၊ confirmed + ငွေပြည့်၊ review၊ cancelled၊ amount မကိုက်ခြင်း | လက်ရှိ guestOutcome စည်းကမ်းသုံးမယ်။ မအတည်ပြုရသေးရင် ငွေဝင်ပြီးလို့ မပြပါ။ Status ပြန်စစ်တာကြောင့် order POST မဖြစ်ပါ |
| Pending recovery၊ callback နှစ်ခါ၊ app restart | Recovery ကို လက်ရှိ flow ကပဲ ဆောင်ရွက်မယ်။ History/Detail ကြည့်ရုံနဲ့ Cart သို့မဟုတ် pending state မရှင်းပါ |
| လိုင်းပြတ်၊ timeout၊ 404၊ API အဟောင်း၊ response ပုံစံမှား | Loading ရပ်ပြီး ပြန်စမ်းနိုင်မယ်။ 404 မှာ သက်တမ်းကုန်တယ်လို့ မခန့်မှန်းဘဲ အော်ဒါအမှတ်နဲ့ ဆိုင်ကို ဆက်သွယ်စစ်ဆေးရန် ပြမယ်။ လိုင်းပြတ်ချိန် receipt မဖျက်ပါ |
| Back မြန်မြန်နှိပ်ခြင်း၊ Guest → Login → Logout၊ receipt ဖယ်နေချိန် response နောက်ကျခြင်း | Session ပြောင်းလျှင် ယခင် request နဲ့ cache ကို ရှင်းမယ်။ ဖယ်ပြီးသားကတ် ပြန်မပေါ်၊ Guest နဲ့ Login ဒေတာ မရောပါ |
| Login User မူလလုပ်ဆောင်ချက် | အကောင့်ပိုင်အော်ဒါ၊ status ၅ မျိုး၊ success-only Reorder၊ legacy ပို့ခနဲ့ courier အော်ဒါ၊ ငွေချေမှု ပြန်စစ်ခြင်း မပျက်ပါ |
| UI နှိုင်းယှဉ်ခြင်း | တူညီတဲ့ mock data သုံးပြီး Login မပြင်မီ/ပြင်ပြီးနဲ့ Guest ကို နှိုင်းမယ်။ Guest သီးသန့် action တွေကလွဲပြီး မူလ layout တူရမယ် |

**နောက်ဆုံးစစ်ဆေးမှု** — API နဲ့ Mobile မှာ `node --test`၊ Mobile မှာ `npx tsc --noEmit` နဲ့ `npx expo export --platform android` ကို သီးခြား output folder သုံးပြီး စစ်မယ်။ Website guest status စမ်းသပ်ချက်ကိုလည်း ပြန် run မယ်။ Repo တိုင်းမှာ ပါဝင်မယ့် diff ကို စစ်မယ်။ မစမ်းနိုင်တာကို Pending လို့ မှတ်မယ်။ ငွေမှား၊ အော်ဒါမှား၊ အကောင့်ဒေတာရော၊ crash၊ မူလ UI ပျက်တာတွေ တွေ့ရင် ပြင်ပြီး ထပ်စမ်းမယ်။

**အဆိုပြု commit** — `test(app): verify guest receipts, payment recovery and original order UI (9.11.3)`။ API မှာ ထပ်ပြင်ရရင် သက်ဆိုင်ရာ repo မှာ သီးခြား commit လုပ်မယ်။

## အကောင်အထည်ဖော်မယ့်အစဉ်

9.11.1 API စမ်းပြီးမှ 9.11.2 Mobile ချိတ်မယ်။ 9.11.3 မှာ နှစ်ဖက်ပေါင်းစစ်မယ်။ Phase တစ်ခုပြီးတိုင်း စမ်းသပ်ရလဒ်နဲ့ commit ကို သီးခြားမှတ်တမ်းတင်မယ်။ နောင် release မှာ API အရင် အသင့်ဖြစ်မှ Mobile ဖြန့်မယ်။ ဒီအစီအစဉ်ထဲမှာ push၊ deploy၊ AAB build၊ local API URL၊ .env နဲ့ production database ပြောင်းလဲမှု မပါပါ။
