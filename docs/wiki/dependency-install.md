# 依存の入れ方と、install スクリプト

npm の部品を乗っ取った攻撃の多くは、入れた瞬間に動くコード(install スクリプト)か、公開されたばかりの版を使う。その2つを避ける設定と、例外の手順を置く。

## 現行

| 設定 | 場所 | 効く npm |
|---|---|---|
| install スクリプトを動かさない(`ignore-scripts=true`) | [.npmrc](../../.npmrc) | すべての版 |
| 公開から7日たった版だけを選ぶ(`min-release-age=7`) | [.npmrc](../../.npmrc) | 版を選ぶとき。npm 12 で確認、npm 10 では効かない |
| スクリプトを確かめた結果(`allowScripts`) | [package.json](../../package.json) | npm 12 |
| npm 12 未満なら警告する(`devEngines`) | [package.json](../../package.json) | npm 10 と 12 で確認 |

- **許可している部品は無い**。スクリプトを持つのは次の5つで、どれも動かさずに lint・型・テスト・ビルドが通る。

  | 部品 | スクリプトの中身 | 要らない理由 |
  |---|---|---|
  | `@google/genai` | `echo` だけ | 何もしない |
  | `esbuild` | 実行ファイルの差し替えと確認 | 本体は OS ごとの別の部品で入る |
  | `fsevents` | ビルド(macOS だけ) | ビルド済みのファイルが入っている |
  | `protobufjs` | 版の書き方の注意を出す | 動作に関わらない |
  | `unrs-resolver` | 本体が無いときに取りに行く | 本体は OS ごとの別の部品で入る |

- **`ignore-scripts` も入れている理由**: `allowScripts` を読むのは npm 12 だけで、CI は Node 22 に付いてくる npm 10 で動く([ci.yml](../../.github/workflows/ci.yml))。npm 10 は、この設定が無いと全部のスクリプトを動かす。
- `ignore-scripts` があると、自分たちの `package.json` の `pre*` / `post*` も動かない。今は1つも無い。

## 依存を足す・上げるとき

npm 12 を使う。Mac 全体の npm を変えなくても、次で動く。

```bash
npx npm@12 install <部品>
```

- **7日の決まりに当たったとき**: `No matching version found … with a date before …` で止まる。待てるなら7日待つ。
- **急ぎの脆弱性修正**: その回だけ外す。`npx npm@12 install <部品>@<版> --min-release-age-exclude=<部品>`。外れるのは名前を書いた部品だけなので、一緒に新しい部品が要るなら、それも書く。理由を PR に残す。
- **スクリプトが要る部品を足すとき**: 中身を読み、`allowScripts` に `true` で書く。`ignore-scripts` が先に効くので、npm 12 だけで入れる形にしてから `.npmrc` の行を外す。

## 未確認

- Vercel のビルドの npm の版。Vercel の資料では Node 22 なら npm 10、24 と 26 なら npm 11 で、プロジェクトの Node の版はリポジトリからは分からない([デプロイと Node の版](deploy-node.md#未確認))。`ignore-scripts` はどの版でも効く。
