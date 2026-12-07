# Google Places・宿泊先・予定作成の接続

Google Text Search (New)で施設を選び、行きたい場所または宿泊先へ独立保存します。選択済みの位置は予定作成へ引き継ぎます。

## 接続設定

1. Google Cloudで開発用プロジェクトを作り、請求先を関連付ける。
2. **Places API (New)** を有効にする。この段階ではMaps JavaScript API・Routes API・Maps Embed APIは不要。
3. サーバー用のキーを作り、API制限をPlaces API (New)へ限定する。サーバーからの呼び出しなのでブラウザー用HTTPリファラー制限のキーとは分ける。IP制限は開発サーバーからGoogleへ接続するときの送信元グローバルIPを対象にし、利用ネットワークが変わった場合は設定も確認する。
4. リポジトリ直下の **.env.local** に `GOOGLE_PLACES_API_KEY` を設定する。既存のOPENAI_API_KEYを消さず、キーをチャット・Git・スクリーンショットへ出さない。`.env.local` はgitignore対象。
5. Viteを再起動する。

```bash
node /Users/koheitakahashi/.npm/_npx/9ed06546b0653f96/node_modules/vite/bin/vite.js --host 0.0.0.0 --port 4173 --config vite.config.mjs
```

http://localhost:4173/ の「Googleマップから追加」を開く。設定済みなら「Googleで検索」が有効になる。未設定なら設定案内を表示し、別画面のGoogleマップへの検索リンクは引き続き利用できる。

## 位置の引き継ぎ・宿泊先

- 行きたい場所・宿泊先の選択時に取得した位置を29日間の専用キャッシュへ保存する。旅行データ・バックアップにはGoogleの座標を残さず、Place ID・本人入力名と日程を保存する。
- 期間内の位置は自動作成で再利用。古い登録・期限切れはPlace DetailsへIDを送って自動取得する。名前でWeb検索したり施設を選び直させたりしない。ID取得に失敗した場合はその理由を表示し、入力を保持して再試行できる。
- Google選択済み施設には曖昧な名称によるWeb検索／Nominatim検索を行わない。未入力の営業時間等は未確認のまま。Google位置を含む旅程は端末内の制約計算で作成し、Google座標を訪問順OpenAI APIへ送らない。
- 宿泊先はtrip.lodgingsへ独立保存する。Google候補選択後、日程と合わせた保存で確定。wishPlacesには追加しない。連泊継承、チェックアウト日の除外、前夜宿泊からの出発、ホテル変更と到着制約を維持。
- Google位置を使う旅行ではOSM地図／OSRM経路を表示せずGoogle専用表示にする。ブラウザー用キー未設定時は施設別Googleマップリンクを表示する。既存のGoogle未連携旅行は従来の地図を維持。

## アプリ内Google地図（任意の追加設定）

1. Google Cloudで **Maps JavaScript API** を有効にする。
2. **Placesサーバーキーとは別のブラウザー用キー**を作り、API制限はMaps JavaScript APIだけ、アプリケーション制限はウェブサイトにする。開発時は `http://localhost:4173/*` のみを許可し、公開時は実際の公開ドメインを追加する。
3. `.env.local`へ `VITE_GOOGLE_MAPS_API_KEY` を追加。これはブラウザーへ公開される用途のキーなので、必ず上記制限を付ける。サーバー専用のGOOGLE_PLACES_API_KEY／OPENAI_API_KEYをこの変数に流用しない。
4. サーバーを再起動してページを再読み込みする。設定前でも場所選択・宿泊設定・予定案の作成は使える。

GoogleMapViewはGoogle地図に位置ピンだけを描画する。直線を経路として表示しない。Google Routes APIは未接続で、時間・距離・料金は実経路取得まで目安／未取得。実Maps JavaScript APIでの地図表示はブラウザー用キー設定後の確認が必要。

## 参照

- https://developers.google.com/maps/documentation/places/web-service/text-search
- https://developers.google.com/maps/documentation/places/web-service/place-details
- https://developers.google.com/maps/documentation/places/web-service/policies
- https://developers.google.com/maps/documentation/places/web-service/place-id
- https://developers.google.com/maps/api-security-best-practices
