const fs = require('fs');
const path = require('path');

// index.html から applyRegulations / extractSections / buildStepsArray 関数を抽出して実行可能にする
const htmlPath = path.join(__dirname, 'index.html');
const htmlContent = fs.readFileSync(htmlPath, 'utf-8');

function extractFunction(name, signature) {
  const escapedSig = signature.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`function ${escapedSig} \\{[\\s\\S]*?\\n    \\}`);
  const m = htmlContent.match(re);
  if (!m) {
    console.error(`${name} 関数が見つかりませんでした。`);
    process.exit(1);
  }
  return m[0];
}

const applyRegulationsStr = extractFunction('applyRegulations', 'applyRegulations(text)');
const extractSectionsStr = extractFunction('extractSections', 'extractSections(text, title)');
const buildStepsArrayStr = extractFunction('buildStepsArray', 'buildStepsArray(stepsRaw)');

const applyRegulations = new Function(`
  return ${applyRegulationsStr};
`)();

const extractSections = new Function('applyRegulations', `
  return ${extractSectionsStr};
`)(applyRegulations);

const buildStepsArray = new Function(`
  return ${buildStepsArrayStr};
`)();

// テストケース定義
const testCases = [
  // 1. しめじ
  { input: "しめじを使います。", expected: "しめじを使います。" },
  { input: "鍋のしめにうどんを入れる。", expected: "鍋のしめにうどんを入れる。" }, // しめ → 締め のルールは削除したため変換されない
  // 2. 彩り
  { input: "彩りよく盛り付ける。", expected: "彩りよく盛り付ける。" },
  { input: "いろどりを添える。", expected: "彩りを添える。" },
  // 3. チンジャオロース
  { input: "チンジャオロースーを作る。", expected: "チンジャオロースーを作る。" },
  { input: "チンジャオロースを作る。", expected: "チンジャオロースーを作る。" },
  // 4. えび・エビチリ
  { input: "えびちりとエビチリ", expected: "エビチリとエビチリ" },
  { input: "エビチリを作る", expected: "エビチリを作る" },
  { input: "エビフライを作る", expected: "えびフライを作る" },
  // 5. センチ・ミリ
  { input: "3センチ幅に切ります。", expected: "3cm幅に切ります。" },
  { input: "5ミリ厚さに切る。", expected: "5mm厚さに切る。" },
  // 6. 度・℃
  { input: "170度のオーブンで", expected: "170℃のオーブンで" },
  { input: "90度回転させる。", expected: "90度回転させる。" },
  { input: "10度に分けて加える。", expected: "10度に分けて加える。" },
  { input: "2回に分けて加える。", expected: "2回に分けて加える。" },
  { input: "3度目の正直", expected: "3度目の正直" },
  // 7. 余る
  { input: "野菜があまる場合は...", expected: "野菜が余る場合は…" },
  { input: "あまったご飯で", expected: "余ったごはんで" }, // ご飯 → ごはん のルールも適用される
  
  // 追加1: Aの後のスペースは材料名の中だけで必要（ここでは単純置換のテストなので、applyRegulations 単体の挙動を確認）
  // 実際には A 砂糖 等は extractSections 内で処理されるが、
  // applyRegulations自体は "合わせたA をかけ" などを変換しない（何もしない）ことを確認する
  { input: "合わせたA をかけ", expected: "合わせたA をかけ" }, // 既にスペースがあればそのまま（変更しない）
  { input: "合わせたAをかけ", expected: "合わせたAをかけ" }, // 勝手にスペースを入れない
  
  // 追加2: 絡まる系の変換
  { input: "タレを絡まって食べる。", expected: "たれをからまって食べる。" },
  { input: "ソースがからまる", expected: "ソースがからまる" }, // 既にひらがな
  { input: "全体に絡める。", expected: "全体にからめる。" },
  
  // 追加3: 乗せ系の変換
  { input: "お皿に乗せた。", expected: "お皿にのせた。" },
  { input: "野菜を乗せます。", expected: "野菜をのせます。" },
  { input: "上に載せる", expected: "上にのせる" },

  // 追加4: 良い、良く、良かったら
  { input: "良かったら作ってみて下さい。", expected: "よかったら作ってみてください。" },
  { input: "良い香りがする", expected: "よい香りがする" },
  { input: "よく炒める", expected: "よく炒める" },

  // 追加5: 「等」の変換
  { input: "ベーコンは6等分に切る。", expected: "ベーコンは6等分に切る。" },
  { input: "塩、胡椒等で味を調える。", expected: "塩、こしょうなどで味を整える。" },

  // 追加6: 「茸」の変換
  { input: "舞茸を炒める。", expected: "舞茸を炒める。" },
  { input: "松茸ご飯を作る。", expected: "松茸ごはんを作る。" },
  { input: "お好みの茸を入れる", expected: "お好みのきのこを入れる" },

  // 追加7: 「丼」の変換
  { input: "牛丼を作りました。", expected: "牛丼を作りました。" },
  { input: "親子丼が食べたい。", expected: "親子丼が食べたい。" },
  { input: "カツ丼と天丼", expected: "カツ丼と天丼" },
  { input: "深めの丼にご飯を盛る", expected: "深めのどんぶりにごはんを盛る" },

  // 追加8: 「榎」の変換
  { input: "榎をほぐす", expected: "えのきをほぐす" },
  { input: "榎本さんに教わった", expected: "榎本さんに教わった" },

  // 追加9: 「等」の否定後読み
  { input: "均等に混ぜる。", expected: "均等に混ぜる。" },
  { input: "対等な立場で。", expected: "対等な立場で。" },
  { input: "平等に分ける。", expected: "平等に分ける。" },
  { input: "同等の量を入れる。", expected: "同等の量を入れる。" },
  
  // 追加10: 「茸」のえのきガード
  { input: "えのき茸を洗う。", expected: "えのき茸を洗う。" },
  { input: "エノキ茸を洗う。", expected: "えのき茸を洗う。" }, 
  
  // 追加11: 「剥がれ」
  { input: "皮が剥がれる。", expected: "皮がはがれる。" },
  { input: "焦げが剥がれた。", expected: "焦げがはがれた。" },

  // 追加12: 行頭のA+日本語
  { input: "Aチューブのおろししょうが", expected: "A チューブのおろししょうが" },
  { input: "  B砂糖", expected: "  B 砂糖" },
  { input: "合わせたAをかけ", expected: "合わせたAをかけ" },
  
  // 追加13: 蓋
  { input: "蓋をする。", expected: "ふたをする。" },
  { input: "鍋の蓋を開ける。", expected: "鍋のふたを開ける。" },

  // 追加14: カタカナ誤爆ガード
  { input: "バニラアイスを添える。", expected: "バニラアイスを添える。" },
  { input: "マニラ麻", expected: "マニラ麻" },
  { input: "ニラ玉を作る。", expected: "にら玉を作る。" },
  { input: "人気タレントが来店。", expected: "人気タレントが来店。" },
  { input: "タレコミがある。", expected: "タレコミがある。" },
  { input: "タレをかける。", expected: "たれをかける。" },
  { input: "エビデンスを示す。", expected: "エビデンスを示す。" },
  { input: "エビアンを飲む", expected: "エビアンを飲む" },
  { input: "エビフライを作る", expected: "えびフライを作る" },

  // 追加15: 載せ、実は、おとも のガード
  { input: "掲載せず", expected: "掲載せず" },
  { input: "事実は", expected: "事実は" },
  { input: "実はですね", expected: "じつはですね" },
  { input: "おともだち", expected: "おともだち" },
  { input: "ご飯のおとも", expected: "ごはんのお供" },

  // 追加16: ルール順序による誤爆防止
  { input: "タマネギを刻む。", expected: "玉ねぎを刻む。" },
  { input: "ネギを刻む。", expected: "ねぎを刻む。" },
  { input: "生地をいれる。", expected: "生地を流し入れる。" },
  { input: "粉をいれる。", expected: "粉類を加える。" },
  { input: "鍋にいれる。", expected: "鍋に入れる。" },

  // 追加17: おかし / お菓子
  { input: "それはおかしい。", expected: "それはおかしい。" },
  { input: "おかしな話です。", expected: "おかしな話です。" },
  { input: "おかしくなった。", expected: "おかしくなった。" },
  { input: "おかしかった。", expected: "おかしかった。" },
  { input: "おかしさがある。", expected: "おかしさがある。" },
  { input: "おかしみがある。", expected: "おかしみがある。" },
  { input: "おかし作りに使う。", expected: "お菓子作りに使う。" },
  { input: "おかしを食べる。", expected: "お菓子を食べる。" },
  { input: "パンもおかしも好き。", expected: "パンもお菓子も好き。" },
  { input: "おかしみたい。", expected: "お菓子みたい。" },

  // 追加18: ダブルクォート・%・!・?・URL保護
  { input: '"syunkon"', expected: '\u201csyunkon\u201d' },
  { input: '"A"と"B"', expected: '\u201cA\u201dと\u201cB\u201d' },
  { input: "100%", expected: "100％" },
  { input: "50%オフ", expected: "50％オフ" },
  { input: "https://ameblo.jp/syunkon/entry-1.html?a=1&b=%20#test!", expected: "https://ameblo.jp/syunkon/entry-1.html?a=1&b=%20#test!" },
  { input: "10分!", expected: "10分！" },
  { input: "OK?", expected: "OK？" },
  { input: "すごい!!!", expected: "すごい！" },
  { input: "えっ!?", expected: "えっ？" },

  // 追加19: 全角分数スラッシュ
  { input: "1／2", expected: "1/2" },
  { input: "1／3", expected: "1/3" },
  { input: "1／4", expected: "1/4" },

  // 追加20: さく / 割く
  { input: "さくっと混ぜる。", expected: "さくっと混ぜる。" },
  { input: "さくさく食感。", expected: "さくさく食感。" },
  { input: "さくらえびを入れる。", expected: "さくらえびを入れる。" },
  { input: "ちいさく切る。", expected: "ちいさく切る。" },
  { input: "手でさく。", expected: "手で割く。" },
  { input: "ささみを細かくさく", expected: "ささみを細かく割く" },

  // 追加21: いれ / 入れ
  { input: "といれに行く。", expected: "といれに行く。" },
  { input: "ていれをする。", expected: "ていれをする。" },
  { input: "まいれば", expected: "まいれば" },

  // 追加22: 臭い / におい
  { input: "生臭い", expected: "生臭い" },
  { input: "青臭い", expected: "青臭い" },
  { input: "焦げ臭い", expected: "焦げ臭い" },
  { input: "にんにく臭い", expected: "にんにく臭い" },
  { input: "臭いが気になる。", expected: "においが気になる。" },

  // 追加23: ワタ / わた
  { input: "ワタシ", expected: "ワタシ" },
  { input: "ワタリガニ", expected: "ワタリガニ" },
  { input: "ピーマンのワタを取る。", expected: "ピーマンのわたを取る。" },

  // 追加24: ヘラ / ゴムベラ
  { input: "ゴムヘラで混ぜる。", expected: "ゴムヘラで混ぜる。" },
  { input: "木ヘラで混ぜる。", expected: "木ヘラで混ぜる。" },
  { input: "シリコンヘラで混ぜる。", expected: "シリコンヘラで混ぜる。" },
  { input: "ヘラで混ぜる。", expected: "ゴムベラで混ぜる。" },

  // 追加25: すきな / 好きな
  { input: "すきなべ", expected: "すきなべ" },
  { input: "すきなだけ", expected: "好きなだけ" },

  // 追加26: おくら / オクラ
  { input: "おくらばせながら", expected: "おくらばせながら" },
  { input: "おくらせて", expected: "おくらせて" },
  { input: "おくらを切る。", expected: "オクラを切る。" },

  // 追加27: さして / 刺して
  { input: "食べさして", expected: "食べさして" },
  { input: "さして変わらない。", expected: "さして変わらない。" },
  { input: "竹串をさして確認する。", expected: "竹串を刺して確認する。" },
  { input: "フォークでさして穴をあける。", expected: "フォークで刺して穴をあける。" },

  // 追加28: 「焼き上がる→焼き上がり」削除の確認
  { input: "焼き上がるまで焼く。", expected: "焼き上がるまで焼く。" },

  // 追加29: 半角カッコ → 全角カッコ（アカウント表記 (@...) は半角維持）
  { input: "みそ(合わせみそ使用)", expected: "みそ（合わせみそ使用）" },
  { input: "1/6個(400g)", expected: "1/6個（400g）" },
  { input: "(@syunkon0507)", expected: "(@syunkon0507)" },
  { input: "（@syunkon0507）", expected: "(@syunkon0507)" },

  // 追加30: 「いれ」の拡張（ちゃ / すぎ / っぱ / ながら）
  { input: "10gいれちゃってもいい", expected: "10g入れちゃってもいい" },
  { input: "いれすぎ注意", expected: "入れすぎ注意" },
  { input: "いれながら混ぜる", expected: "入れながら混ぜる" },
  { input: "いれっぱなし", expected: "入れっぱなし" },

  // 追加31: 全角1文字の単位記号 → 半角英字（℃ は維持）
  { input: "2㎝ぐらい", expected: "2cmぐらい" },
  { input: "5㎜幅", expected: "5mm幅" },
  { input: "200㎖", expected: "200ml" },
  { input: "1㎏", expected: "1kg" },
  { input: "100㏄", expected: "100ml" },
  { input: "100cc", expected: "100ml" },
  { input: "100ｃｃ", expected: "100ml" },
  { input: "100CC", expected: "100ml" },
  { input: "broccoli", expected: "broccoli" },
  { input: "180℃", expected: "180℃" }
];

console.log("=== Notation Rules Test ===");
let passed = 0;
let failed = 0;

testCases.forEach((tc, index) => {
  const result = applyRegulations(tc.input);
  if (result === tc.expected) {
    console.log(`[PASS] Case ${index + 1}`);
    passed++;
  } else {
    console.log(`[FAIL] Case ${index + 1}`);
    console.log(`  Input   : ${tc.input}`);
    console.log(`  Expected: ${tc.expected}`);
    console.log(`  Actual  : ${result}`);
    failed++;
  }
});

console.log("===========================");
console.log(`Total: ${testCases.length}, Passed: ${passed}, Failed: ${failed}`);

// extractSections テスト
console.log("\n=== Extract Sections Test ===");
let secPassed = 0;
let secFailed = 0;

function assertEq(label, actual, expected) {
  if (actual === expected) {
    console.log(`[PASS] ${label}`);
    secPassed++;
  } else {
    console.log(`[FAIL] ${label}`);
    console.log(`  Expected: ${JSON.stringify(expected)}`);
    console.log(`  Actual  : ${JSON.stringify(actual)}`);
    secFailed++;
  }
}

const s1 = extractSections(
  [
    "紹介文です。",
    "＜材料＞",
    "卵 2個",
    "米 2合",
    "＜作り方＞",
    "1. ここがポイントです。よく混ぜます。",
    "2. コツはよく混ぜることです。",
    "3. 焦げないよう注意して焼きます。",
    "★ポイント",
    "熱いまま食べる。"
  ].join("\n"),
  "テストレシピ"
);
assertEq("extractSections: 卵2個/米2合を分量に誤抽出しない", s1.servings, "");
assertEq("extractSections: ＜作り方＞見出しをsteps先頭に含めない", s1.steps.startsWith("＜作り方＞"), false);
assertEq("extractSections: 本文中のポイント/コツ/注意で途中分割しない", s1.steps.includes("焦げないよう注意して"), true);
assertEq("extractSections: 行頭★ポイントでonepointに分割する", s1.onepoint.includes("熱いまま食べる。"), true);

const s2 = extractSections(
  [
    "紹介です。",
    "材料（2人分）",
    "豚肉 200g",
    "作り方",
    "1. 焼く。",
    "Q. 保存できますか？",
    "A. 冷蔵3日です。"
  ].join("\n"),
  "Q&Aテスト"
);
assertEq("extractSections: 材料（2人分）の分量を抽出", s2.servings, "2人分");
assertEq("extractSections: 作り方見出しを除外", s2.steps, "1. 焼く。");
assertEq("extractSections: 行頭Q.でonepointへ分割", s2.onepoint, "Q. 保存できますか？\nA. 冷蔵3日です。");

const s3 = extractSections("＜材料＞（10個分）\n薄力粉 100g\n＜作り方＞\n1. 焼く。", "個分テスト");
assertEq("extractSections: 材料（10個分）の分量を抽出", s3.servings, "10個分");

const s4 = extractSections("＜材料＞\n（作りやすい分量）\n大根 1本\n＜作り方＞\n1. 漬ける。", "作りやすい分量テスト");
assertEq("extractSections: 作りやすい分量を抽出", s4.servings, "作りやすい分量");

const s5 = extractSections(
  [
    "紹介文1行目です。",
    "",
    "紹介文2行目です。",
    "＜材料＞",
    "・白菜…1/6個(400g)",
    "",
    "・豚こま切れ肉…150gぐらい",
    "",
    "・A みそ(合わせみそ使用)…大さじ1と1/2ぐらい",
    "",
    "・チューブのおろしにんにく…2㎝ぐらい。なくてもいい",
    "",
    "・バターまたはマーガリン…5gぐらい。10gいれちゃってもいい",
    "＜作り方＞",
    "1. 白菜を切る。",
    "",
    "2. 炒めてみそ(合わせみそ使用)を加える。",
    "",
    "★ポイント",
    "お好みでどうぞ。"
  ].join("\n"),
  "空行詰めテスト"
);
assertEq("extractSections: 紹介文の空行（段落区切り）は維持する", s5.intro, "紹介文1行目です。\n\n紹介文2行目です。");
assertEq(
  "extractSections: 材料の空行を詰め、カッコ/単位/いれ変換を適用する",
  s5.ingredients,
  [
    "・白菜…1/6個（400g）",
    "・豚こま切れ肉…150gぐらい",
    "・A みそ（合わせみそ使用）…大さじ1と1/2ぐらい",
    "・チューブのおろしにんにく…2cmぐらい。なくてもいい",
    "・バターまたはマーガリン…5gぐらい。10g入れちゃってもいい"
  ].join("\n")
);
assertEq(
  "extractSections: 作り方の空行を詰め、カッコ変換を適用する",
  s5.steps,
  [
    "1. 白菜を切る。",
    "2. 炒めてみそ（合わせみそ使用）を加える。"
  ].join("\n")
);

console.log(`Section Total: ${secPassed + secFailed}, Passed: ${secPassed}, Failed: ${secFailed}`);

// buildStepsArray テスト
console.log("\n=== Build Steps Array Test ===");
let stepPassed = 0;
let stepFailed = 0;

function assertDeepEq(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (ok) {
    console.log(`[PASS] ${label}`);
    stepPassed++;
  } else {
    console.log(`[FAIL] ${label}`);
    console.log(`  Expected: ${JSON.stringify(expected)}`);
    console.log(`  Actual  : ${JSON.stringify(actual)}`);
    stepFailed++;
  }
}

assertDeepEq(
  "buildStepsArray: 空行と＜作り方＞/作り方行を除外",
  buildStepsArray("＜作り方＞\n\n1. 切る。\n作り方\n2. 焼く。\n   \n【作り方】\n3. 盛る。"),
  [
    { recipe_explanation: "1. 切る。" },
    { recipe_explanation: "2. 焼く。" },
    { recipe_explanation: "3. 盛る。" }
  ]
);

console.log(`BuildSteps Total: ${stepPassed + stepFailed}, Passed: ${stepPassed}, Failed: ${stepFailed}`);

// wordPairs配列の順序衝突チェック（あるルールが、後方のルールの部分文字列になっているケースの検知）
const wordPairsMatch = htmlContent.match(/const wordPairs = (\[[\s\S]*?\]);/);
let overlapFound = false;

if (wordPairsMatch) {
  // evalを用いて配列をパース
  const wordPairs = eval(wordPairsMatch[1]);
  console.log("\n=== Checking for Rule Overlaps ===");
  
  for (let i = 0; i < wordPairs.length; i++) {
    for (let j = i + 1; j < wordPairs.length; j++) {
      if (wordPairs[j][0].includes(wordPairs[i][0])) {
        console.warn(`[WARNING] Overlap detected: '${wordPairs[i][0]}' (index ${i}) will prematurely overwrite part of '${wordPairs[j][0]}' (index ${j}).`);
        overlapFound = true;
      }
    }
  }
  
  if (!overlapFound) {
    console.log("No overlapping rules found (longer patterns are properly placed first).");
  }
} else {
  console.warn("Could not extract wordPairs for overlap checking.");
}

if (failed > 0 || secFailed > 0 || stepFailed > 0 || overlapFound) {
  process.exit(1);
}
