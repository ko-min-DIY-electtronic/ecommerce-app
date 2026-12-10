# E-Commerce App (`uedc-app`) — စစ်ဆေးတွေ့ရှိချက်နှင့် ပြင်ဆင်ရန် အစီအစဉ်

> **စစ်ဆေးသည့်ရက်စွဲ:** 2026-12-10
> **လက်ရှိ App Stack (Phase 4.4 ပြီးနောက်):** Expo SDK `58.1.2` · Expo Router `58.0.35` · React `19.3.0` · React Native `0.88.2` (New Architecture) · Zustand `4.5.7`
> **မှတ်ချက်:** တွေ့ရှိချက်များနှင့် line number များသည် မူလစစ်ဆေးချိန် snapshot အပေါ် အခြေခံထားသည်။ ပြီးစီးသော ပြင်ဆင်မှုများကို သက်ဆိုင်ရာအချက်အောက်တွင် မှတ်တမ်းတင်ထားသည်။

---

## 1. App ဖွဲ့စည်းပုံ အကျဉ်းချုပ်

- **Navigation (`app/_layout.tsx`, `app/(tabs)/_layout.tsx`):**
  - Tab 4 ခု: `Home` (`index.tsx`), `Search` (`search.tsx`), `Cart` (`cart.tsx`), `Profile` (`profile.tsx`) — Custom floating tab bar (`components/CustomTabBar.tsx`) ဖြင့် ချိတ်ဆက်ထားသည်။
  - Stack / Modal routes: `product/[id].tsx` (modal), `collection/[category].tsx`, `favorites.tsx`, `+not-found.tsx`
- **State Management (`store/`):**
  - `store/cartStore.ts` (Cart items, add/remove/quantity, total)
  - `store/wishlistStore.ts` (Wishlist items toggle/remove)
  - လက်ရှိတွင် Backend API မရှိသေးဘဲ screen တိုင်း၌ Hardcoded Mock Data များဖြင့်သာ အလုပ်လုပ်နေသည်။

---

## 2. Performance နှေးနေရသည့် အဓိက အကြောင်းရင်းများ

1. **Remote Image Optimization နှင့် Cache — Phase 2.1 ပြီးစီး (2026-12-10)**
   - **မူလတွေ့ရှိချက်:** Screen 7 ခုတွင် React Native `<Image>` သာ သုံးခဲ့ပြီး `100x100` thumbnail များအတွက်ပါ Unsplash `w=1374`, `w=1470`, `w=1524` ကဲ့သို့ ပုံကြီးများကို load လုပ်နေခဲ့သည်။
   - **ပြင်ဆင်ပြီး:** `components/RemoteImage.tsx` ကို Home၊ Search၊ Cart၊ Collection၊ Product detail၊ Favorites နှင့် Profile တို့တွင် သုံးထားသည်။ [Expo Image](https://docs.expo.dev/versions/latest/sdk/image/) ၏ `cachePolicy="memory-disk"`၊ neutral SVG loading placeholder၊ `contentFit="cover"`၊ `recyclingKey` နှင့် cache-hit တွင် skip လုပ်သော `150ms` transition ကို တစ်နေရာတည်းမှ သတ်မှတ်ထားသည်။
   - **Request size ညှိပြီး:** `utils/imageSource.ts` တွင် thumbnail `320px`၊ card `640px`၊ detail gallery `960px`၊ hero/large category banner `1280px` ဟူ၍ pixel budgets သတ်မှတ်ထားသည်။ [Unsplash resizing parameters](https://unsplash.com/documentation#dynamically-resizable-images) ဖြင့် `q=75`, `auto=format`, `fit=max` ထည့်ပြီး width နှင့် ထပ်မြှောက်မည့် `dpr` ကို ဖယ်ရှားထားသည်။ `ixid` အပါအဝင် attribution metadata ကို ထိန်းထားပြီး အခြား provider/signed/local URLs များကို မပြောင်းပါ။
   - **Cache identity:** Query parameters ကို တည်ငြိမ်စွာ စီထားသဖြင့် မူလ width/quality ကွာသည့် photo တစ်ပုံကို တူညီသော preset ဖြင့် သုံးသောအခါ source URL/cache key တူညီသည်။ Search၊ Cart နှင့် Favorites thumbnails များတွင် ထပ်သုံးနိုင်သည်။
   - **စမ်းသပ်ထားသော payload:** Speaker photo (`photo-1589001181560-a8df1800e501`) အတွက် WebP negotiation ပါသော HEAD request တွင် မူလ `1374px / q=80` JPEG သည် `212,047 bytes` ဖြစ်ပြီး optimized `320px / q=75` WebP သည် `20,416 bytes` ဖြစ်သည် — ဤစမ်းထားသည့်ပုံတွင် `90.4%` ခန့် လျော့သည်။ Response နှစ်ခုလုံး HTTP 200 နှင့် `Cache-Control: public, max-age=31536000` ရသည်။
   - **စစ်ဆေးပြီး:** TypeScript၊ URL sizing/idempotence၊ attribution ထိန်းထားမှု၊ အခြား URL များ မပြောင်းကြောင်း checks နှင့် `git diff --check` အောင်မြင်သည်။ `npx expo export --platform all --clear --max-workers 2 --output-dir /tmp/komin-phase21-export` ဖြင့် Android/iOS Hermes bundles နှင့် Web static routes 13 ခု export လုပ်နိုင်သည်။ Browser တွင် screen 7 ခု၏ ပုံများ load ဖြစ်ပြီး decoded widths သည် `320/640/960/1280px` presets နှင့် ကိုက်ညီကြောင်း စစ်ထားသည်။ Search → Product → Add to Cart၊ wishlist → Favorites နှင့် Collection navigation တို့လည်း အလုပ်လုပ်ပြီး runtime error မတွေ့ပါ။
   - **ထပ်စမ်းရန်:** Native device/simulator တွင် disk-cache hit နှင့် app restart ပြီးနောက် cache ပြန်သုံးနိုင်မှုကို စမ်းရန် ကျန်သည်။ Web တွင် browser HTTP cache ကို အသုံးပြုသည်။

2. **List Virtualization — Phase 2.2 ပြီးစီး (2026-12-10)**
   - **Home:** `app/(tabs)/index.tsx` တွင် vertical `FlatList` တစ်ခုတည်းဖြင့် hero header၊ categories နှင့် featured products ကို ပြထားသည်။ `utils/gridRows.ts` က ပထမ category ကို full-width၊ ကျန် cards များကို နှစ်ခုစီ row ဖွဲ့ပေးပြီး odd item နောက်ဆုံးတစ်ခုလည်း မပျောက်ပါ။ List အတွင်း same-direction list ထပ်မထည့်ထားပါ။
   - **Cart / Collection / Profile:** Cart items၊ Collection two-column grid နှင့် Profile order history ကို `FlatList` ပြောင်းထားသည်။ Cart total footer ကို အောက်တွင် ထိန်းထားပြီး Profile settings/header နှင့် Log Out footer ကို list နှင့် ချိတ်ထားသည်။ Collection တွင် empty state ထည့်ထားသည်။ Home နှင့် Profile နောက်ဆုံး row များ tab bar အောက်မဖုံးရန် bottom padding ထည့်ထားသည်။
   - **Keys / updates:** [React Native FlatList](https://reactnative.dev/docs/flatlist) အတိုင်း item/row ID keys သုံးထားသည်။ Phase 2.2 တွင် wishlist update အတွက် ထည့်ထားသည့် `extraData` ကို Phase 2.5 တွင် သက်ဆိုင်ရာ button နှင့် badge subscriptions များဖြင့် အစားထိုးထားသည်။ [Rendering configuration](https://reactnative.dev/docs/optimizing-flatlist-configuration) အရ list တစ်မျိုးစီ၏ initial render၊ batch နှင့် window size ကို ကန့်သတ်ထားသည်။ Variable-height rows များတွင် fixed `getItemLayout` မထည့်ထားပါ။
   - **Product gallery:** `components/ProductImageGallery.tsx` တွင် horizontal paged `FlatList` သုံးပြီး container ၏ measured width ဖြင့် page width/offset ကို တွက်ထားသည်။ Resize ဖြစ်လျှင် လက်ရှိ photo index ကို ထိန်းပေးသည်။ Gallery initial render သည် 1 page၊ batch 2 နှင့် window 3 ဖြစ်သည်။ Fixed product details အတွက် vertical `ScrollView` နှင့် bounded stars/specifications/order-line maps များကို ဆက်သုံးထားသည်။
   - **Code / export စစ်ပြီး:** `npx --no-install tsc --noEmit` နှင့် `git diff --check` အောင်မြင်သည်။ Grid helper ကို items 0–101 ခု၊ odd/even၊ first-full-width၊ order နှင့် key stability အတွက် စစ်ထားသည်။ `EXPO_OFFLINE=1 npx expo export --platform all --clear --max-workers 2 --output-dir /tmp/komin-phase22-export` ဖြင့် Android/iOS Hermes bundles နှင့် Web static routes 13 ခု export လုပ်နိုင်သည်။
   - **UI စစ်ပြီး:** Mobile width `390px` တွင် Home နောက်ဆုံး odd card၊ Cart add/quantity/remove/empty state၊ wishlist → Favorites မှ ပြန်ဖယ်ပြီး Home heart ပြန်ပြောင်းမှု၊ Collection Add နှင့် Profile order/footer ကို စစ်ထားသည်။ Gallery photo 2 သို့ swipe ပြီး `390px → 640px → 390px` ပြောင်းရာတွင် photo index နှင့် page offset ကိုက်ညီနေသည်။
   - **Long-list စမ်းသပ်မှု:** Repository အပြင် `/tmp` fixture copy တွင် Home products 203 ခု၊ Cart items 200 ခု၊ Collection products 202 ခု၊ Profile orders 202 ခုနှင့် gallery photos 100 ခုဖြင့် Web export စမ်းထားသည်။ List လေးခုလုံး နောက်ဆုံး fixture item 200 အထိ scroll လုပ်နိုင်သည်။ ထပ်ဖြည့် fixture texts 200 ခုအနက် တစ်ပြိုင်နက် DOM တွင် တွေ့ရသည့် အများဆုံးအရေအတွက်သည် Home 17၊ Cart 31၊ Collection 32၊ Profile 37 ဖြစ်ပြီး gallery တွင် photo 100 သို့ ရောက်ချိန် image/placeholder DOM nodes 5 ခုသာ ရှိသည်။ Runtime error နှင့် virtualization warning မတွေ့ပါ။ Fixture data ကို app source တွင် မထည့်ထားပါ။
   - **ထပ်စမ်းရန်:** အထက်ပါ mount counts သည် browser စမ်းသပ်မှုဖြစ်ပြီး native FPS/memory benchmark မဟုတ်ပါ။ Device/simulator တွင် fast scrolling၊ image loading နှင့် frame timing ကို ထပ်စစ်ရန် ကျန်သည်။

3. **`CustomTabBar` Render တိုင်း `console.log` ထုတ်နေခြင်း — Phase 2.3 ပြီးစီး (2026-12-10)**
   - **ပြင်ပြီး:** SDK 58 upgrade commit `7ba9d95` တွင် `CustomTabBar` ကို `components/CustomTabBar.tsx` သို့ ရွှေ့စဉ် `state.routes.map(...)` အတွင်းရှိ `console.log(route)` ကို ဖယ်ရှားခဲ့သည်။ လက်ရှိ `fix/phase-2-performance` branch တွင် ထိုပြင်ဆင်ချက် ပါဝင်ပြီး tab bar နှင့် tab layout source နှစ်ခုစလုံးတွင် `console.*` call မရှိကြောင်း စစ်ထားသည်။
   - **Cart badge:** `app/(tabs)/_layout.tsx` သည် cart item စုစုပေါင်းကို store မှ ယူပြီး `CustomTabBar` သို့ ပေးသည်။ Phase 2.2 browser စမ်းသပ်မှုတွင် item ထည့်ခြင်း၊ quantity ပြောင်းခြင်းနှင့် ဖယ်ရှားခြင်းတို့အပြီး badge update ကို စစ်ထားသည်။

4. **Reanimated & Worklets Version Mismatch နှင့် မလိုအပ်သော Babel Plugin Overhead — Phase 2.4 ပြီးစီး (2026-12-10)**
   - **Version ကိုက်ညီမှု:** SDK 58 သတ်မှတ်ချက်၊ `package.json`၊ lockfile နှင့် installed packages တို့တွင် Reanimated `4.7.1` နှင့် Worklets `0.13.0` ကိုက်ညီပြီး package တစ်ခုစီ version တစ်မျိုးသာ ရှိသည်။ Reanimated ၏ peer ranges တွင် React Native `0.88.2` နှင့် Worklets `0.13.0` ပါဝင်သည်။ [Reanimated compatibility](https://docs.swmansion.com/react-native-reanimated/docs/guides/compatibility/)
   - **Babel config:** Phase 4.2 တွင် manual `react-native-reanimated/plugin` ကို ဖယ်ထားပြီး လက်ရှိ `babel-preset-expo` (`58.0.29`) က Worklets plugin ကို အလိုအလျောက် တစ်ကြိမ်သာ ထည့်သည်။ Android၊ iOS နှင့် Web တို့၏ resolved Babel config နှင့် worklet compile output တွင် `0.13.0` metadata ကို စစ်ထားသည်။ ဤ plugin သည် build အချိန်တွင် အလုပ်လုပ်ပြီး `CustomTabBar` render အတွင်း မခေါ်ပါ။ [Expo SDK 58 Reanimated setup](https://docs.expo.dev/versions/v58.0.0/sdk/reanimated/)
   - **ဆုံးဖြတ်ချက်:** `CustomTabBar` တွင် Reanimated/Worklets imports မရှိပါ။ Expo Router ၏ optional peers နှင့် drawer dependency တို့သည် SDK နဲ့ ကိုက်ညီသည့် package တစ်စုံတည်းကို resolve လုပ်နေသဖြင့် SDK သတ်မှတ်ထားသည့် versions နှင့် Expo preset configuration ကို ဆက်သုံးထားသည်။
   - **စစ်ဆေးပြီး:** `EXPO_OFFLINE=1 npx --no-install expo install --check`၊ TypeScript၊ npm dependency tree၊ Android/iOS autolinking နှင့် `git diff --check` အောင်မြင်သည်။ Native device ပေါ်တွင် Worklets runtime ကို မစမ်းသပ်ရသေးပါ။

5. **Zustand Store Selector များကြောင့် Unnecessary Re-render ဖြစ်ခြင်း — Phase 2.5 ပြီးစီး (2026-12-10)**
   - **Home / Collection:** `components/WishlistButton.tsx` ရှိ heart တစ်ခုစီက သက်ဆိုင်ရာ product ID ၏ saved state ကို boolean selector ဖြင့် ရွေးယူသည်။ Wishlist ပြောင်းလဲမှုကို list `extraData` မှတစ်ဆင့် ပြန်တင်စရာမလိုတော့ဘဲ saved state ပြောင်းသည့် button က update လုပ်သည်။ Heart ကိုနှိပ်လျှင် product card navigation မဖြစ်စေရန် propagation ကို ရပ်ထားပြီး screen reader label တွင် product နှင့် လုပ်ဆောင်ချက်ကို ဖော်ပြသည်။
   - **Cart / Favorites / Profile:** Cart နှင့် Favorites က အသုံးပြုသည့် items နှင့် actions ကိုသာ ရွေးယူသည်။ Profile ၏ Favorites badge သာ wishlist count ကို subscribe လုပ်သဖြင့် wishlist ပြောင်းလဲတိုင်း order list ကို render မလုပ်ရပါ။ Cart tab badge က cart quantity စုစုပေါင်းကို selector ဖြင့် ဆက်ယူသည်။ [Zustand selectors](https://zustand.docs.pmnd.rs/learn/guides/prevent-rerenders-with-use-shallow)
   - **Render စစ်ပြီး:** ယာယီ Web export တွင် Home နှင့် Collection နှစ်ခုစလုံး၌ wishlist toggle တစ်ကြိမ်စီလုပ်ရာ နှိပ်လိုက်သည့် heart တစ်ခုသာ ပြန် render ဖြစ်သည်။ Parent screen နှင့် ကျန် heart များတွင် render အသစ်မတွေ့ပါ။ Favorites မှ item ဖယ်ရာတွင် Profile screen render အသစ်မတွေ့ဘဲ Favorites badge `2 → 1 → မပြတော့` ဟု update ဖြစ်သည်။ စမ်းသပ် log များကို ယာယီ copy တွင်သာ ထည့်ထားသည်။
   - **စစ်ဆေးပြီး:** TypeScript၊ `git diff --check`၊ Android/iOS Hermes bundles နှင့် Web static routes 13 ခု export အောင်မြင်သည်။ Browser တွင် Home/Collection saved state၊ Favorites remove/Move to Cart၊ cart quantity၊ total၊ tab badge နှင့် empty states ကို စမ်းထားပြီး runtime error မတွေ့ပါ။ Render စစ်ဆေးမှုကို Web မှာ လုပ်ခဲ့သည်။

6. **Search Input တွင် Debounce နှင့် `useMemo` မပါခြင်း — Phase 2.6 ပြီးစီး (2026-12-10)**
   - **Debounce:** `app/(tabs)/search.tsx` တွင် input စာသား ချက်ချင်းပြပြီး ရိုက်တာ `250ms` ရပ်မှ filter အတွက် query အသစ်ကို သုံးသည်။ Query ပြောင်းလျှင် သို့မဟုတ် screen unmount ဖြစ်လျှင် စောင့်နေသည့် timer ကို ဖျက်သည်။ Search/Enter နှိပ်လျှင် ချက်ချင်းရှာပြီး input ရှင်းလိုက်လျှင် catalog ပြန်ပြသည်။ [React useEffect](https://react.dev/reference/react/useEffect)
   - **Memoized results:** Filter ရလဒ်ကို state ထဲ သီးသန့်သိမ်းမည့်အစား debounced query မှ `useMemo` ဖြင့် တွက်သည်။ Query အစ/အဆုံး whitespace ဖြတ်ပြီး စာလုံးအကြီးအသေးမရွေး product name ဖြင့် ရှာသည်။ `FlatList` ရဲ့ row renderer နဲ့ key extractor ကို component အပြင်မှာ သတ်မှတ်ထားပြီး query တည်ငြိမ်ပြီးမှ match မရှိလျှင် `No products found` ပြသည်။ [React useMemo](https://react.dev/reference/react/useMemo)
   - **စစ်ဆေးပြီး:** TypeScript၊ `git diff --check`၊ Android/iOS Hermes bundles နှင့် Web static routes 13 ခု export အောင်မြင်သည်။ ယာယီ Web စမ်းသပ် copy တွင် `WAtCH` စာလုံး ၅ လုံးဆက်ရိုက်ရာ input event ၅ ကြိမ်အတွက် `watch` filter တစ်ကြိမ်သာ တွက်ပြီး product ၂ ခု ပြသည်။ `  WATCH  ` ဟု ပြောင်းရာ တူညီသောရလဒ်ကို ပြန်သုံးသည်။ No results၊ pending query ရှိစဉ် whitespace ဖြင့် ရှင်းခြင်း၊ Enter ဖြင့် timer မစောင့်ဘဲ ရှာခြင်းနှင့် Product Detail link ကို စစ်ထားပြီး runtime error မတွေ့ပါ။

---

## 3. UI / UX ပြင်ဆင်သင့်သည့် နေရာများ

### 3.1 အရေးကြီး Functional & UX Bug များ
1. **Collection Screen မှ Product နှိပ်လျှင် Cart သို့ ရောက်သွားခြင်း — Phase 3.1.1 ပြီးစီး (2026-12-10)**
   - Product card နှိပ်လျှင် `/product/[id]` သို့ သက်ဆိုင်ရာ ID ဖြင့် ဝင်သည်။ `Add` နှိပ်လျှင် ပစ္စည်းကို cart ထဲထည့်ပြီး `/cart` ဖွင့်သည်။ Heart နှိပ်လျှင် wishlist ကို update လုပ်ပြီး Collection မှာပဲ နေသည်။
   - Leather Wallet ကို Wireless Earbuds ၏ ID `6` နှင့် မထပ်စေရန် ID `7` ပေးထားသည်။ Wallet နှင့် Luxury Perfume (ID `11`) တို့၏ အခြေခံ data ကို Collection နှင့် Product Detail က အတူသုံးသည်။
   - TypeScript နှင့် Web export အောင်မြင်သည်။ Browser တွင် Electronics၊ Fashion၊ Beauty မှ card ခြောက်ခုလုံး၊ Wishlist၊ Collection Add နှင့် Search မှ Wireless Earbuds route ကို စစ်ထားသည်။
2. **Collection Screen တွင် Scroll ဆွဲမရခြင်း — Phase 3.1.2 ပြန်စစ်ပြီး (2026-12-10)**
   - Phase 2.2 တွင် ပြောင်းထားသည့် two-column `FlatList` က Collection header အောက်ရှိ နေရာကို `flex: 1` ဖြင့် ယူထားသည်။ လက်ရှိ category တစ်ခုတွင် product နှစ်ခုသာရှိ၍ row တစ်တန်းက viewport ထဲ ဆံ့လျှင် scroll လုပ်စရာမရှိပါ။
   - လက်ရှိ branch ကို အခြေခံထားသည့် ယာယီ Web copy တွင် products 33 ခုဖြင့် `390 × 844` viewport မှာ စမ်းထားသည်။ Header နေရာမရွှေ့ဘဲ နောက်ဆုံး odd card ကို မြင်ရသည်အထိ scroll ဆင်းနိုင်ပြီး ထိပ်သို့ ပြန်တက်ကာ product detail ဖွင့်နိုင်သည်။ TypeScript နှင့် Web fixture export အောင်မြင်ပြီး browser runtime error မတွေ့ပါ။ လက်ရှိ scroll implementation တွင် ထပ်ပြင်စရာ မတွေ့ပါ။
3. **Product Detail Modal တွင် Crash / `undefined` ပြသည့် Bug — Phase 3.1.3 ပြင်ပြီး (2026-12-10)**
   - လက်ရှိ code တွင် missing rating ကို ဖုံးထားသည့် guard ရှိပြီးသားဖြစ်သည်။ Rating နှင့် reviews ကို သီးခြားစစ်ပြီး finite rating `0–5` နှင့် non-negative safe-integer review count ရှိမှ ပြသည်။ Missing reviews ကို `0` ဟု မယူဆတော့ဘဲ တကယ်ပေးထားသည့် zero ကိုသာ ပြသည်။ Rating stars တွင် screen reader label ပါသည်။
   - Product lookup type ကို unknown ID တွင် `undefined` ဖြစ်နိုင်ကြောင်း ဖော်ပြပြီး Product not found guard အပြီးမှ Add-to-Cart handler တည်ဆောက်သည်။
   - Component render/handler စမ်းသပ်မှုတွင် product 8 ခု၊ unknown/malformed/missing ID နှင့် missing/zero/invalid rating/review combinations 8 မျိုးကို စစ်ထားသည်။ ပစ္စည်းမှန် cart ထဲဝင်ပြီး `undefined`၊ `NaN` နှင့် `Infinity` text မပေါ်ကြောင်း အောင်မြင်သည်။ TypeScript၊ `git diff --check` နှင့် Android/iOS/Web export အောင်မြင်သည်။ Native device modal runtime ကို မစမ်းသပ်ရသေးပါ။
4. **Product Detail Image Gallery Width ကို `400` Fix ထားခြင်း — Phase 2.2 တွင် ပြင်ပြီး**
   - `components/ProductImageGallery.tsx` က container width ကို measure လုပ်၍ page width/offset ကို တွက်ပေးသည်။ Gallery height `400` ကို ဆက်ထိန်းထားပြီး resize ဖြစ်သည့်အခါ လက်ရှိ photo ကို ဆက်ပြပေးသည်။
5. **Product Detail Modal တွင် Close/Back Button နှင့် Wishlist Button မပါခြင်း — Phase 3.1.5 ပြင်ပြီး (2026-12-10)**
   - Safe area အတွင်း fixed header တွင် 44px Close နှင့် Wishlist buttons ထည့်ထားသည်။ Close နှိပ်လျှင် previous screen ကို ပြန်သွားပြီး navigation history မရှိလျှင် Home ကို replace လုပ်သည်။ Product not found အခြေအနေတွင်လည်း Close ပါသည်။
   - Product Detail က Home/Collection နှင့် အတူသုံးသည့် `WishlistButton` ကို သုံးထားသည်။ ရှိပြီးသား brand data ကို ထည့်ပေးပြီး brand မသိသော Speaker/Earbuds တို့အတွက် empty brand သုံးသည်။ Wishlist save/remove နှင့် Favorites screen တို့ ချက်ချင်းညီနေသည်။
   - TypeScript၊ Android/iOS/Web export၊ browser Home → Detail → save → Close နှင့် Favorites → Detail → remove → Close စမ်းသပ်မှု အောင်မြင်သည်။ History ရှိ/မရှိ နှင့် unknown product Close fallback ကို component handler စမ်းသပ်မှုဖြင့် စစ်ထားသည်။ Native device runtime ကို မစမ်းသပ်ရသေးပါ။
6. **Cart Screen တွင် Checkout Button ပိတ်ထားခြင်း — Phase 3.1.6 Demo checkout ပြီးစီး (2026-12-10)**
   - Cart ၏ `Proceed to Checkout` ကို ဖွင့်ပြီး `/checkout` နှင့် ချိတ်ထားသည်။ အသုံးပြုသူရွေးထားသည့် local demo flow အတိုင်း name၊ phone၊ delivery address validation၊ live cart summary နှင့် demo confirmation ထည့်ထားသည်။ Demo ဖြစ်ကြောင်း checkout နှင့် confirmation တွင် ရှင်းပြထားသည်။
   - Cancel လုပ်လျှင် cart ကို ထိန်းထားပြီး confirm လုပ်ပြီးမှ item/quantity/total snapshot ကို ပြကာ cart ကို ရှင်းသည်။ Double submission ကို guard လုပ်ထားသည်။ Empty cart အတွက် shopping ပြန်သွားနိုင်ပြီး order submit မပြပါ။ Demo receipt သည် လက်ရှိ checkout screen မှာသာ ရှိပြီး payment/backend/order history persistence မချိတ်ထားပါ။
   - TypeScript နှင့် Android/iOS/Web export အောင်မြင်သည်။ Browser တွင် quantity 2 နှင့် total `$599.98`၊ required-field/phone validation၊ cancel၊ demo confirmation၊ cart clear နှင့် direct empty checkout ကို စစ်ပြီး runtime error မတွေ့ပါ။ Native device keyboard/runtime ကို မစမ်းသပ်ရသေးပါ။
   - `quantity` လျှော့ရာတွင်လည်း `1` အောက် လျှော့၍မရဘဲ (line 44) `0` ဖြစ်လျှင် remove confirm လုပ်ပေးသည့် UX မရှိပါ။
7. **Profile Screen ရှိ Menu Button များ အလုပ်မလုပ်ခြင်း — Phase 3.1.7 Demo menus ပြီးစီး (2026-12-10)**
   - Edit Profile နှင့် Shipping Address ကို validation ပါသည့် dialogs ဖြင့် ပြင်သိမ်းနိုင်သည်။ Name/email ကို Profile header တွင် ပြပြီး name/phone/address ကို နောက်ဖွင့်သည့် demo checkout တွင် prefill လုပ်သည်။ Cancel နှိပ်လျှင် draft changes မသိမ်းပါ။
   - Payment Methods က demo checkout တွင် payment မကောက်ဘဲ saved method မရှိကြောင်း ဖော်ပြသည်။ Recent Orders နှစ်ခုလုံးကို နှိပ်၍ sample order details ကြည့်နိုင်သည်။ Favorites flow ကို ဆက်ချိတ်ထားသည်။
   - Log Out confirmation ပြီးလျှင် demo profile/contact/address ကို ရှင်းပြီး Guest view ပြသည်။ Use demo profile ဖြင့် ပြန်စနိုင်သည်။ Profile state သည် လက်ရှိ app session တွင်သာ ရှိပြီး authentication backend နှင့် payment integration မပါသေးပါ။
   - TypeScript၊ Android/iOS/Web export နှင့် browser form validation၊ save/cancel၊ payment info၊ sample order details၊ checkout prefill၊ logout cancel/confirm၊ demo reentry နှင့် Favorites စမ်းသပ်မှု အောင်မြင်သည်။ Native device keyboard/runtime ကို မစမ်းသပ်ရသေးပါ။
8. **Home Screen Category Card Touch Area သေးခြင်း — Phase 3.1.8 ပြင်ပြီး (2026-12-10)**
   - Category card တစ်ခုလုံးကို navigation handler ပေးထားပြီး `Shop Now` ကို card အတွင်း label အဖြစ် ပြထားသည်။ Touch target တစ်ခုတည်းတွင် category အမည်ပါတဲ့ accessible button label နှင့် pressed opacity feedback ပါသည်။
   - TypeScript၊ Web export နှင့် `git diff --check` အောင်မြင်သည်။ `390 × 844` browser viewport တွင် category သုံးခုလုံး၏ ပုံထောင့်၊ နာမည်၊ Shop Now နေရာတို့ကို နှိပ်၍ စုစုပေါင်း 9 ကြိမ် route စစ်ထားသည်။ Back တစ်ကြိမ်ဖြင့် Home ပြန်ရပြီး Enter keyboard activation လည်း အလုပ်လုပ်သည်။ Runtime error မတွေ့ပါ။

### 3.2 Data, Currency & Persistence ပြဿနာများ
9. **ငွေကြေးယူနစ် (Currency) မတူညီခြင်း — Phase 3.2.9 ပြင်ပြီး (2026-12-10)**
   - `utils/currency.ts` ၏ shared formatter ဖြင့် Home၊ Search၊ Collection၊ Product Detail၊ Favorites၊ Cart၊ Profile/sample orders နှင့် demo checkout/confirmation အားလုံးကို `1,234.50 MMK` ပုံစံညှိထားသည်။ လက်ရှိ demo numeric amounts ကို ဆက်သုံးပြီး exchange-rate conversion မလုပ်ထားပါ။
   - Zero၊ thousands grouping၊ decimal places၊ quantity total နှင့် floating-point display ကို စစ်ထားသည်။ TypeScript၊ Android/iOS/Web export နှင့် `git diff --check` အောင်မြင်သည်။ Browser တွင် screen/flow 10 နေရာ၏ MMK display၊ cart quantity 2 ၏ `599.98 MMK` နှင့် confirmation total ကို စစ်ပြီး runtime error မတွေ့ပါ။
10. **Product Data များ Screen အလိုက် ကွဲလွဲနေခြင်း — Phase 3.2.10 ပြင်ပြီး (2026-12-10)**
    - `data/products.ts` တွင် product 8 ခုနှင့် category metadata ကို စုထားသည်။ Home featured list၊ Search၊ Collection နှင့် Product Detail က catalog တစ်ခုတည်းကို သုံးသည်။ Primary image ကို gallery ပထမပုံမှ ဆင်းသက်ပေးပြီး cart/wishlist ထဲသို့ လိုအပ်သည့် snapshot fields သာ ကူးထည့်သည်။ မူလ wallet/perfume သီးသန့်ဖိုင်ကို ဖယ်ရှားထားသည်။
    - ID `6` သည် Earbuds၊ `7` သည် Wallet၊ `11` သည် Perfume ဖြစ်သည်။ Search တွင် product 8 ခုလုံး ရှာနိုင်ပြီး Electronics တွင် Speaker/Earbuds ပါသည်။ Home featured IDs `1,2,3` ကို ဆက်သုံးထားသည်။ Category/unknown ID lookup များတွင် empty list သို့မဟုတ် Product not found ပြသည်။
    - Unique IDs၊ category membership၊ lookup reference၊ primary/gallery image consistency၊ cart/wishlist snapshot နှင့် quantity merge checks အောင်မြင်သည်။ TypeScript၊ Android/iOS/Web export နှင့် `git diff --check` အောင်မြင်သည်။ Browser တွင် Search → Detail product 8 ခုလုံး၊ MMK prices၊ Collection Wallet/Electronics နှင့် Perfume Cart/Favorites flow ကို စစ်ပြီး runtime error မတွေ့ပါ။
11. **Cart နှင့် Wishlist Data များ App ပိတ်လျှင် ပျောက်သွားခြင်း — Phase 3.2.11 ပြင်ပြီး (2026-12-10)**
    - Zustand `persist` နှင့် ရှိပြီးသား AsyncStorage ကို သုံး၍ `komin-cart` / `komin-wishlist` keys နှစ်ခုတွင် version `1` ဖြင့် items သာ သိမ်းသည်။ Quantity၊ remove၊ Wishlist toggle နှင့် demo checkout clear တို့ storage သို့ ဆက်သိမ်းသည်။ [Zustand persistence](https://zustand.docs.pmnd.rs/reference/integrations/persisting-store-data)
    - Startup တွင် stores နှစ်ခု hydration ပြီးမှ shopping screens ပြသည်။ Saved items ၏ types၊ finite price၊ positive integer quantity နှင့် unique IDs ကို စစ်ပြီး store actions များကို လက်ရှိ code မှ ဆက်သုံးသည်။ Corrupt data / unsupported version / read failure ဖြစ်လျှင် Retry သို့မဟုတ် user ရွေးသည့် Reset saved cart and favorites ကို ပြသည်။
    - Write များကို key အလိုက် အစဉ်လိုက်လုပ်ပြီး write failure ဖြစ်လျှင် နောက်ဆုံး snapshot ကို memory တွင် ထိန်းကာ Retry saving ပြသည်။ Profile/contact/delivery forms ကို ဤ storage ထဲ မသိမ်းပါ။
    - Store restart စမ်းသပ်မှုတွင် quantity/total၊ remove/clear၊ items-only payload၊ read/write failure/retry နှင့် corrupt/future-version data မပျက်ကြောင်း အောင်မြင်သည်။ Browser reload တွင် cart quantity 2 / `599.98 MMK`၊ Favorites restore/removal နှင့် demo checkout clear ကို စစ်ထားသည်။ TypeScript၊ Android/iOS/Web export နှင့် `git diff --check` အောင်မြင်သည်။ Native device app restart/runtime ကို ထပ်စမ်းရန် ကျန်သည်။

### 3.3 Layout & Visual Design Polish
12. **Floating Tab Bar နှင့် Bottom Content ထပ်နေခြင်း — Phase 3.3.12 ပြင်ပြီး (2026-12-10)**
    - Floating pill ကို normal layout flow အတွင်း wrapper ဖြင့် နေရာယူစေပြီး content နှင့် tab bar ကို ခွဲထားသည်။ Native bottom/side safe-area insets ကို wrapper တွင် ထည့်တွက်ပြီး Web safe areas ကို ရှိပြီးသား root CSS က ကိုင်တွယ်သည်။ Tabs screen များ၏ SafeAreaView မှ bottom edge ကို ဖယ်ထားသည်။
    - Home/Profile ရှိ `110px` padding နှင့် Cart ရှိ `80px` margin ကို ဖယ်ထားသည်။ Search list padding ကို content container သို့ ရွှေ့ထားသည်။ Tab items တွင် selected state/accessible labels၊ minimum 50px height နှင့် small-screen flex widths သတ်မှတ်ထားသည်။
    - TypeScript၊ Android/iOS/Web export နှင့် `git diff --check` အောင်မြင်သည်။ Browser `390×844` တွင် Home Add၊ Search နောက်ဆုံး product၊ Profile Log Out နှင့် Cart Checkout အားလုံး bar အပေါ်ရှိသည်။ `320×568` နှင့် `844×390` တွင် Cart/Search content မထပ်ဘဲ tab targets အားလုံး viewport ထဲဆံ့ပြီး Checkout flow အလုပ်လုပ်သည်။ Native inset `0/34px` နှင့် side `44px` ကို component စမ်းသပ်မှုဖြင့် စစ်ထားသည်။ Native device rotation/home indicator ကို ထပ်စမ်းရန် ကျန်သည်။
13. **Theme / Design System မညီညာခြင်း**
    - `Home` နှင့် `Collection` တွင် Dark background (`#000`) ပေါ်၌ White card (`#FFF`) နှင့် raw `color: 'red'` brand text သုံးထားသော်လည်း `Search` နှင့် `Profile` တွင် Dark card (`#1A1A1A`) များ သုံးထားသည်။
    - `CustomTabBar.tsx` တွင် Icon library 4 မျိုး (`MaterialIcons`, `FontAwesome`, `Feather`, `FontAwesome5`) ရောသုံးထားသည်။ တစ်မျိုးတည်း (ဥပမာ `Ionicons` သို့မဟုတ် `Feather`) ညှိသင့်သည်။
    - Cart ထဲထည့်လိုက်ချိန်တွင် Toast / Haptic feedback (`expo-haptics` package ရှိပြီးသားဖြစ်သော်လည်း မသုံးထားပါ) ထည့်ပေးသင့်သည်။

---

## 4. SDK, Dependencies & TypeScript Update လုပ်သင့်သည့် အချက်များ

1. **TypeScript Error 36 ခု ရှင်းလင်းရန် (`npx tsc --noEmit` ရလဒ်)**
   - `app/components/CustomTabBar.tsx` & `app/(tabs)/_layout.tsx`: `CustomTabBarProps` type တွင် `totalItems: number` ထပ်ထည့်ရန်။
   - `app/collection/[category].tsx`: `ViewStyle`, `TextStyle`, `ImageStyle` များကို `'react-native'` မှ import မလုပ်ဘဲ သုံးထားသဖြင့် Error 24 ခုတက်နေသည်။
   - `app/(tabs)/index.tsx` & `app/collection/[category].tsx`: `*.png` import အတွက် type declaration (`expo-env.d.ts` / `declarations.d.ts`) စစ်ဆေးရန်။
   - `app/(tabs)/search.tsx` (line 132): Web-only style ဖြစ်သော `outlineStyle: 'none'` ကို `StyleSheet.create` ထဲ ထည့်ထားသဖြင့် TS error တက်နေသည်။
   - `app/product/[id].tsx`: `PRODUCTS` object ကို `Record<number, Product>` type သတ်မှတ်ရန်။
2. **Reanimated / Worklets Version ညှိရန် — ပြီးစီး (2026-12-10)**
   - **မှတ်တမ်းအခြေအနေ:** ဤအချက်သည် SDK 54 အောက်တွင် လုပ်ခဲ့သော ပြင်ဆင်မှုဖြစ်သည်။ နောက်ပိုင်း Phase 4.4 တွင် SDK 58 အတွက် version အသစ်များသို့ ဆက်ရွှေ့ထားသည်။
   - Expo SDK 54 ၏ `bundledNativeModules.json` သတ်မှတ်ချက်အတိုင်း `react-native-reanimated: ~4.1.1` (ဤအဆင့်ပြီးချိန် resolved `4.1.6`) နှင့် `react-native-worklets: 0.5.1` ကို manifest၊ lockfile နှင့် installed dependencies တွင် ကိုက်ညီကြောင်း စစ်ဆေးခဲ့သည်။ Worklets `0.7.1` ကို ဖယ်ရှားပြီး package နှစ်ခုစလုံး version တစ်မျိုးစီသာ ရှိခဲ့သည်။
   - `babel.config.js` မှ manual `react-native-reanimated/plugin` ကို ဖယ်ရှားပြီး Expo preset ၏ automatic Worklets plugin ကို သုံးထားသည်။ Project root မှ preset resolve မလုပ်နိုင်သော build error ကို `babel-preset-expo: ~54.0.12` dev dependency ထည့်၍ ဖြေရှင်းထားသည်။ `CustomTabBar.tsx` ရှိ mismatch ကြောင့် ပိတ်ထားကြောင်း comment နှင့် unused commented imports များကို ဖယ်ရှားထားသည်။
   - **စစ်ဆေးပြီး:** `npx tsc --noEmit`၊ `EXPO_OFFLINE=1 npx expo install --check`၊ dependency duplicate/compatibility checks နှင့် Android/iOS/Web Babel smoke checks အောင်မြင်သည်။ Platform သုံးခုလုံးတွင် Worklets plugin တစ်ခုသာ ပါဝင်ပြီး `0.5.1` ဖြင့် worklet compile လုပ်နိုင်သည်။ `EXPO_OFFLINE=1 npx expo export --platform all --clear --max-workers 2 --output-dir /tmp/komin-phase42-export` ဖြင့် Android/iOS Hermes bundles နှင့် Web static routes 15 ခုကို export လုပ်နိုင်သည်။
   - **ပြန်ဖွင့်ရန်:** လက်ရှိ SDK 58 အတွက် restart/rebuild ညွှန်ကြားချက်ကို Phase 4.4 တွင် ကြည့်ရန်။ ဤအဆင့်တွင် device/simulator runtime ကို မစမ်းသပ်ခဲ့ပါ။
3. **လိုအပ်သော Package များ ထည့်သွင်းပြီး မလိုအပ်သည်များ ဖယ်ရှားရန် — ပြီးစီး (2026-12-10)**
   - **မှတ်တမ်းအခြေအနေ:** အောက်ပါ package ထည့်သွင်းမှုသည် SDK 54 အဆင့်မှတ်တမ်းဖြစ်ပြီး လက်ရှိ SDK 58 versions ကို Phase 4.4 တွင် ဆက်လက်ညှိထားသည်။
   - **ထည့်ပြီး:** [Expo SDK 54 package သတ်မှတ်ချက်](https://github.com/expo/expo/blob/sdk-54/packages/expo/bundledNativeModules.json) အတိုင်း `expo-image: ~3.0.11` (resolved `3.0.11`) နှင့် `@react-native-async-storage/async-storage: 2.2.0` ကို ထည့်သွင်းထားပြီး manifest၊ lockfile နှင့် installed versions ကိုက်ညီသည်။
   - **ဖယ်ရှားပြီး:** Source imports မရှိသော `react-icons` ကို manifest၊ lockfile နှင့် installed dependencies မှ ဖယ်ရှားထားသည်။ Unused `app/components/backuo.jsx` နှင့် `app/(tabs)/_layout.tsx` ရှိ unused `styles` ကိုလည်း ဖယ်ရှားထားသည်။ Backup file ကြောင့် ပေါ်နေသော `/components/backuo` route မပါဝင်တော့ပါ။
   - **NativeWind စစ်ပြီး:** `tsconfig.json` တွင် `nativewind-env.d.ts` reference မရှိတော့ကြောင်း အတည်ပြုထားသည်။
   - **စစ်ဆေးပြီး:** `npx tsc --noEmit`၊ `EXPO_OFFLINE=1 npx expo install --check`၊ package/lockfile consistency၊ `npm ls` နှင့် iOS/Android native autolinking checks အောင်မြင်သည်။ `EXPO_OFFLINE=1 npx expo export --platform all --clear --max-workers 2 --output-dir /tmp/komin-phase43-export` ဖြင့် Android/iOS Hermes bundles နှင့် Web static routes 14 ခုကို export လုပ်နိုင်သည်။ `git diff --check` လည်း အောင်မြင်သည်။
   - **ဆက်လုပ်ရန်:** Image migration ကို Phase 2.1 တွင် ပြီးထားပြီး Phase 3 တွင် cart/wishlist persistence ကို AsyncStorage နှင့် ချိတ်ရန် ကျန်သည်။ Custom development client သုံးပါက native modules အသစ်များ ပါဝင်စေရန် rebuild လုပ်ရန်။ Device/simulator runtime ကို မစမ်းသပ်ရသေးပါ။
4. **Expo SDK Version Status — SDK 58 သို့ upgrade ပြီး (2026-12-10)**
   - **Status ပြင်ဆင်ချက်:** မူလမှတ်ချက်ရှိ SDK 54 ကို လက်ရှိ release ဟု ယူဆ၍ မရတော့ပါ။ [Expo maintenance policy](https://expo.dev/changelog/sdk-57) အရ SDK 54 critical-fix window သည် 2026 September/October အထိသာ ဖြစ်ပြီး [SDK 58](https://expo.dev/changelog/sdk-58) ကို 2026-10-15 တွင် ထုတ်ပြန်ထားသည်။ စစ်ဆေးသည့်နေ့ npm registry ၏ `latest` သည် `58.1.2` ဖြစ်သည်။
   - **အဆင့်လိုက် ရွှေ့ပြောင်းမှု:** အသုံးပြုသူ ရွေးချယ်ထားသည့် SDK 58 target သို့ [Expo upgrade လမ်းညွှန်](https://docs.expo.dev/workflow/upgrading-expo-sdk-walkthrough/) အတိုင်း major တစ်ဆင့်စီ dependency alignment နှင့် TypeScript check လုပ်ပြီး ရွှေ့ထားသည်။

     | အဆင့်ပြီးချိန် Expo | React | React Native | Expo Router | Dependency / TypeScript |
     |---|---|---|---|---|
     | `55.0.32` | `19.2.0` | `0.83.10` | `55.0.18` | အောင်မြင် |
     | `56.0.24` | `19.2.3` | `0.85.3` | `56.2.22` | အောင်မြင် |
     | `57.0.34` | `19.2.3` | `0.86.3` | `57.0.32` | အောင်မြင် |
     | **`58.1.2`** | **`19.3.0`** | **`0.88.2`** | **`58.0.35`** | **အောင်မြင်** |

   - **လက်ရှိ dependencies:** Expo modules အားလုံးကို SDK 58 ၏ `bundledNativeModules.json` အတိုင်း ညှိထားသည်။ Reanimated `4.7.1`၊ Worklets `0.13.0`၊ `expo-image 58.0.19`၊ AsyncStorage `2.2.0`၊ `babel-preset-expo 58.0.29`၊ TypeScript `6.0.3` နှင့် React types `19.3.x` ကို သုံးထားသည်။ SDK 58 manifest မှ clean lockfile ပြန်တွက်၍ `npm ci` အောင်မြင်ပြီး `npm ls --all` တွင် dependency problems မရှိပါ။
   - **Router migration:** [SDK 55 → 56 migration](https://docs.expo.dev/router/migrate/sdk-55-to-56/) အတိုင်း `@react-navigation/*` imports/dependencies ကို ဖယ်ရှားပြီး tab types ကို `expo-router/js-tabs` မှ ယူထားသည်။ `components/CustomTabBar.tsx` သို့ component ရွှေ့ထားပြီး [SDK 58 API](https://docs.expo.dev/router/migrate/sdk-57-to-58/) အတိုင်း `emitter` / `navigateToTab(route.key)` ကို သုံးထားသည်။ `/components/CustomTabBar` route မပေါ်တော့ပါ။
   - **Config / runtime:** SDK 55 တွင် ဖယ်ရှားထားသော `newArchEnabled` ကို `app.json` မှ ရှင်းထားပြီး Expo CLI က လိုအပ်သော image/splash/status-bar config plugins များကို ထည့်ထားသည်။ `.nvmrc` ဖြင့် Node 24 LTS ကို ရွေးထားပြီး `package.json` engines ကို supported Node lines နှင့် ညှိထားသည်။ စမ်းသပ်မှုများကို Node `24.12.0` ဖြင့် လုပ်ခဲ့သည်။
   - **Web safe area:** [SDK 58 web safe-area လမ်းညွှန်](https://docs.expo.dev/develop/user-interface/safe-areas/#usage-with-web) အတိုင်း `global.css` တွင် root safe-area padding ထည့်ပြီး initial exported HTML တွင် stylesheet ပါဝင်ကြောင်း စစ်ထားသည်။ TypeScript 6 side-effect CSS import အတွက် `types/styles.d.ts` ထည့်ထားသည်။
   - **အောင်မြင်သော checks:** `npx tsc --noEmit`၊ `EXPO_OFFLINE=1 npx expo install --check` (installed SDK map အသုံးပြု)၊ manifest/lock/installed version checks၊ native package duplicate checks၊ Android/iOS/Web Worklets compilation (`0.13.0`) နှင့် iOS/Android autolinking checks အောင်မြင်သည်။
   - **Build / browser checks:** `npx expo export --platform all --clear --max-workers 2 --output-dir /tmp/komin-phase44-verified-export` ဖြင့် Android/iOS Hermes bundles နှင့် Web static routes 13 ခု export လုပ်နိုင်သည်။ Browser တွင် Home/Search/Cart/Profile tabs၊ product detail၊ search filtering၊ add-to-cart နှင့် quantity/total/badge updates ကို စမ်းထားပြီး runtime error မတွေ့ပါ။ `git diff --check` လည်း အောင်မြင်သည်။
   - **Native generation:** မူရင်း source အပြင် `/tmp/komin-phase44-native` copy ထဲတွင် `npx expo prebuild --no-install --platform all` အောင်မြင်သည်။ iOS `SceneDelegate.swift` / `UIApplicationSceneManifest` ပါဝင်ပြီး minimum iOS target သည် `16.4` ဖြစ်သည်။ ဤ Mac တွင် Xcode အပြည့် မရှိသဖြင့် native binary build နှင့် device/simulator runtime ကို မစမ်းသပ်ရသေးပါ။
   - **Expo Doctor:** `expo-doctor 1.21.9` checks **19/20 အောင်မြင်**သည်။ React Native Directory metadata check သည် `unexpected server response` ကြောင့် မပြီးနိုင်ခဲ့ပါ။ ဤ check ကို မပိတ်ထားဘဲ external service ပြန်ရချိန်တွင် ထပ်စစ်ရန် ကျန်သည်။
   - **ပြန်ဖွင့်ရန်:** `nvm use` ပြီး `npx expo start --clear` ဖြင့် Metro ပြန်ဖွင့်ရန်။ ယခင် development client ကို SDK 58 native build အသစ်ဖြင့် rebuild လုပ်ပြီးမှ အသုံးပြုရန်။

---

## 5. ဦးစားပေး ပြင်ဆင်သင့်သည့် အဆင့်များ (Action Roadmap)

| အဆင့် | ဦးစားပေး | လုပ်ဆောင်ရန် |
|---|---|---|
| **Phase 1** | **Critical Bugs & TS** | မူလ TypeScript errors ကို SDK upgrade တွင် ရှင်းပြီး လက်ရှိ check အောင်မြင်သည်။ Gallery width ကို Phase 2.2၊ Collection navigation ကို Phase 3.1.1၊ missing `rating`/`reviews` ကို Phase 3.1.3 တွင် ပြင်ပြီး။ |
| **Phase 2** | **Performance** | **2.1 Image optimization/cache၊ 2.2 FlatList migration၊ 2.3 Tab bar logging၊ 2.4 Reanimated/Worklets compatibility၊ 2.5 Zustand selectors နှင့် 2.6 Search debounce/memoization ပြီးစီး**။ |
| **Phase 3** | **UX & Data** | Shared local catalog၊ MMK formatting၊ Cart/Wishlist AsyncStorage persistence နှင့် Tab bar safe-area/content clearance ပြီးစီး။ Demo checkout နှင့် Modal Close/Wishlist controls ထည့်ပြီး။ Theme/design system polish ဆက်လုပ်ရန် ကျန်သည်။ |
