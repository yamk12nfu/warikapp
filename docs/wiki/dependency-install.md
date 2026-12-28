# 依存の入れ方と、install スクリプト

npm の部品を乗っ取った攻撃の多くは、入れた瞬間に動くコード(install スクリプト)か、公開されたばかりの版を使う。その2つを避ける設定と、例外の手順を置く。

## 現行

| 設定 | 場所 | 効く npm |
|---|---|---|
| install スクリプトを動かさない(`ignore-scripts=true`) | [.npmrc](../../.npmrc) | すべての版(git から直接入れる部品は除く。下の説明) |
| 公開から7日たった版だけを選ぶ(`min-release-age=7`) | [.npmrc](../../.npmrc) | 版を選ぶときだけ。npm 11.10 以降。npm 10 では効かない |
| スクリプトを確かめた結果(`allowScripts`) | [package.json](../../package.json) | npm 11.16 以降。ただし npm 11 は、書いていない部品のスクリプトを動かす |
| npm 12 未満なら警告する(`devEngines`) | [package.json](../../package.json) | npm 10 と 12 で確認 |

- **許可している部品は無い**。スクリプトを持つと lockfile に印が付いているのは次の5つで、どれも動かさずに lint・型・テスト・ビルドが通る。

  | 部品 | スクリプトの中身 | 要らない理由 |
  |---|---|---|
  | `@google/genai` | `echo` だけ | 何もしない |
  | `esbuild` | 実行ファイルの差し替えと確認 | 本体は OS ごとの別の部品で入る |
  | `fsevents` | 無い(印だけ) | ビルド済みのファイルが入っている |
  | `protobufjs` | 版の書き方の注意を出す | 動作に関わらない |
  | `unrs-resolver` | 本体が無いときに取りに行く | 本体は OS ごとの別の部品で入る |

- **`ignore-scripts` も入れている理由**: npm 10 は `allowScripts` を読まず、CI は Node 22 に付いてくる npm 10 で動く([ci.yml](../../.github/workflows/ci.yml))。この設定が無いと、npm 10 は全部のスクリプトを動かす。
- `ignore-scripts` があると、自分たちの `package.json` の `pre*` / `post*` も動かない。今は1つも無い。
- **git から直接入れる部品は使わない**。npm 10 は `ignore-scripts` があっても、その部品の `prepare` を動かす。今の lockfile には1つも無い。npm 12 は git の部品を既定で断る。
- **7日の決まりは lockfile を後から調べない**。`npm ci` は、新しすぎる版が lockfile に入っていてもそのまま入れる。npm 10 で更新した lockfile は CI では見つからないので、下の手順を守る。

## 依存を足す・上げるとき

`install` だけでなく `update` と `audit fix` も npm 12 で動かす。手元の npm を変えなくても、次で動く。npm 自身も公開から7日たった版にするため、版を最後まで書く(`npx` を起動する npm 10 には7日の決まりが効かない)。

```bash
npx npm@12.2.3 install <部品>
npx npm@12.2.3 ci          # lockfile に抜けが無いか確かめる
```

- **7日の決まりに当たったとき**: 版を書かないと、何も言わずに7日より前の版が入る。入った版を必ず確かめる。版を書いたときは `No matching version found … with a date before …` で止まる。待てるなら7日待つ。
- **急ぎの脆弱性修正**: その回だけ外す。`npx npm@12.2.3 install <部品>@<版> --min-release-age-exclude=<部品>`。外れるのは名前を書いた部品だけなので、一緒に出る部品もまとめて外す。Next.js なら `--min-release-age-exclude=next --min-release-age-exclude=eslint-config-next '--min-release-age-exclude=@next/*'`。理由を PR に残す。
- **外し忘れに注意**: OS ごとの部品(`@next/swc-*` など)が新しすぎると、npm は何も言わずに lockfile から落とす。npm 10 の `npm ci` は通ってしまい、Next.js はビルド中に本体を自分で取りに行く。上の `npx npm@12.2.3 ci` なら `Missing: … from lock file` で止まる。
- **スクリプトが要る部品を足すとき**: 中身を読み、`allowScripts` に `true` で書く。それでも `ignore-scripts` が先に効くので動かない。`.npmrc` の行を外してよいのは、CI・Vercel・手元のすべてが npm 12 になってから。1か所でも npm 10 が残っていると、そこで全部の部品のスクリプトが動く。確かめた版だけを許可するため、`"<部品>@<版>": true` と版まで書く。

## 未確認

- Vercel のビルドの npm の版。Vercel の資料では Node 22 なら npm 10、24 と 26 なら npm 11 で、プロジェクトの Node の版はリポジトリからは分からない([デプロイと Node の版](deploy-node.md#未確認))。`ignore-scripts` はどの版でも効く。
- 公開から7日未満の版が lockfile にあるとき(急ぎの例外を使ったとき)に、Vercel の `npm install` がそのまま入れるか。
