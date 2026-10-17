/* Visitor experience, draft 1. Original, non-canonical scenes based on public lore.
   Keep narrative and transitions separate from rendering so all paths can be checked. */
(function (root, factory) {
  const story = factory();
  if (typeof module === "object" && module.exports) module.exports = story;
  else root.VisitorStory = story;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const version = 1;
  const storageKey = "lunier-visitor-v1";
  const scenes = [
    {
      id: "landmark", title: "最初の目印", time: "夕方", image: "noagriff-main.jpg", landscape: "ノアグリフ地区",
      paragraphs: ["背後にあったはずの扉は、もう見えない。冷たい風が、あなたの服の裾を揺らす。", "街道が分かれている。遠くの灯りと、ぬかるみに残る足跡。風の合間には、誰かの声も聞こえた。"],
      question: "何を頼りに、最初の一歩を踏み出す？",
      choices: [
        { id: "light", label: "灯りのほうへ歩く", hint: "人がいるかもしれない。足元を確かめながら。", result: "低い石壁に囲まれた休み処に出た。卓の灯りのそばで、一枚の紙が風に鳴っている。", memory: "灯りを目印に、休み処を見つけた。" },
        { id: "footprints", label: "三人分の足跡をたどる", hint: "まだ新しい足跡が、石壁の向こうへ続いている。", result: "重なった足跡は、石壁の角へ続いていた。その先には、三つの人影。卓の上で、一枚の紙が浮き上がった。", memory: "三人分の足跡をたどり、休み処に着いた。" },
        { id: "voices", label: "話し声に耳を澄ます", hint: "風がやむのを待って、声のするほうへ。", result: "「そこ、滑るよ」誰かの声に足を止める。声のする石壁の向こうに、旅人たちの休み処が見えた。卓の上で紙がはためいている。", memory: "風の合間の声を頼りに、休み処に着いた。" }
      ]
    },
    {
      id: "map", title: "風に飛ぶ地図", time: "夕暮れ", image: "ruzea-main.jpg", landscape: "ルゼア地区",
      paragraphs: ["卓からさらわれた紙が、足元へ滑ってくる。地図だ。すぐ先には水たまりがある。", "三人の旅人の一人が、慌てて手を伸ばした。あなたは、その紙のすぐそばにいる。"],
      question: "地図が濡れる前に、どう動く？",
      choices: [
        { id: "catch", label: "手を伸ばして、地図の端をつかむ", hint: "風に持っていかれる前に。", result: "紙の端はつかめた。赤髪の旅人が駆け寄り、あなたから地図を受け取る。濡れずに残った紙を、二人で卓へ戻した。", voice: "赤髪の旅人", quote: "助かった！ あたしだけじゃ間に合わなかったかも。", memory: "飛ばされた地図を、自分の手でつかんだ。" },
        { id: "stone", label: "近くの平たい小石で、地図を留める", hint: "乾いた地面にあるうちに、端を押さえよう。", result: "地図が再び浮く前に、小石で端を留めた。淡い髪の旅人が紙を拾い、小石ごと卓へ運ぶ。", voice: "淡い髪の旅人", quote: "その石、しばらく借りてもいい？ また飛ばないように。", memory: "小石で地図を留め、風から守った。" },
        { id: "call", label: "「地図が飛んでいる！」と知らせる", hint: "紙より先に、あなたの声を届ける。", result: "声に振り向いた紫髪の旅人が、壁際で地図を受け止めた。あなたを見て、静かに頷く。", voice: "紫髪の旅人", quote: "ありがとう。見失わずに済んだわ。", memory: "地図が飛ぶことを知らせ、旅人に届けた。" }
      ]
    },
    {
      id: "wish", title: "知らない地名", time: "宵", image: "sephiros-main.jpg", landscape: "セフィロス地区",
      paragraphs: ["三人の旅人が、あなたの服装と、来た道を見比べる。「どこへ向かっているの？」", "答えようとしても、この世界の地名を一つも知らない。地図を見ても、帰り道は分からなかった。"],
      question: "今の気持ちを、どんな言葉で伝える？",
      choices: [
        { id: "home", label: "「元いた場所へ帰りたい」", hint: "帰り道が分からないことを、打ち明ける。", result: "紫髪の旅人は、分からないことを簡単に約束しなかった。その言葉に、少し息がほどける。", voice: "紫髪の旅人", quote: "帰り道ね。今ここで、分かるとは言えない。でも、一人で探さなくてもいい。", memory: "元いた場所へ帰りたいと、初めて打ち明けた。" },
        { id: "learn", label: "「ここがどんな場所か、知りたい」", hint: "見知らぬ景色に、名前がほしい。", result: "淡い髪の旅人が、地図の上の文字を指す。初めて聞く名前が、見知らぬ景色に輪郭を与えた。", voice: "淡い髪の旅人", quote: "ここはリユニエ。まずは、その名前を覚えておいて。", memory: "この土地の名がリユニエだと知った。" },
        { id: "rest", label: "「今は、安全な場所で休みたい」", hint: "歩き続ける前に、ひと息つきたい。", result: "赤髪の旅人が卓のそばを空けてくれる。ようやく足を止めると、肩に入っていた力に気づいた。", voice: "赤髪の旅人", quote: "それなら、まず座ろう。無理して歩くことないって。", memory: "安全な場所で休みたいと伝え、席を分けてもらった。" }
      ]
    },
    {
      id: "shelter", title: "消えかけた灯り", time: "夜", image: "sephiros-main.jpg", landscape: "セフィロス地区",
      paragraphs: ["暗い街道へは出ず、三人と夜明けまでここで休むことにした。地図には、炎に彩られた街や、月明かりを受ける建物が描かれている。", "風が強まり、卓の灯りが細くなる。このままでは、地図の道筋も読めない。三人が手を動かす。あなたにも、できることがありそうだ。"],
      question: "三人と、どうやって灯りのそばを守る？",
      choices: [
        { id: "wind", label: "風の来る側に立ち、風よけになる", hint: "石壁の切れ目を、少しだけふさぐ。", result: "あなたが立った分だけ、炎の揺れがおさまる。紫髪の旅人が、地図の折り目をゆっくり伸ばした。", voice: "紫髪の旅人", quote: "ありがとう。ここなら、落ち着いて確かめられるわ。", memory: "風よけに立ち、卓の灯りを守った。" },
        { id: "hold", label: "地図の端を、一緒に押さえる", hint: "三人の手が足りないところを支える。", result: "あなたが紙を押さえると、淡い髪の旅人がもう一方の端を留めた。細い指が、道の続きへ動く。", voice: "淡い髪の旅人", quote: "これで見える。次の道標は、ここ。", memory: "地図を一緒に押さえ、道筋を確かめた。" },
        { id: "sign", label: "軒下から、街道の道標を確かめる", hint: "休み処を離れず、外の様子を知らせる。", result: "「道標が見える」と伝えると、赤髪の旅人が頷く。卓の地図と、実際の街道がつながった。", voice: "赤髪の旅人", quote: "よし。出る前に分かってよかった！", memory: "軒下から道標を見つけ、街道の様子を伝えた。" }
      ]
    },
    {
      id: "departure", title: "夜明けの一歩", time: "明け方", image: "noagriff-main.jpg", landscape: "ノアグリフ地区",
      paragraphs: ["それからしばらく、四人は灯りを囲んで過ごした。やがて空の色が少し薄くなり、街道の輪郭が戻ってくる。", "三人は立ち上がるが、あなたを急かさない。歩き出す前に、伝えたい言葉がある。"],
      question: "扉の向こうで出会った三人に、何を伝える？",
      choices: [
        { id: "together", label: "「一緒に行ってもいい？」", hint: "次の道標まで、同じ道を歩いてみたい。", result: "赤髪の旅人が、あなたの歩幅に合わせて足を緩める。遠くまでの約束ではなく、まずは次の道標まで。そう思うと、一歩が軽くなった。", voice: "赤髪の旅人", quote: "もちろん。歩きながら話そう！", memory: "三人と歩きたいと、自分から伝えた。" },
        { id: "ask", label: "「三人は、何を探しているの？」", hint: "助けてくれた人たちのことを、もう少し知りたい。", result: "紫髪の旅人が、地図を畳む。答えの先にある長い物語を、あなたはまだ知らない。", voice: "紫髪の旅人", quote: "失くしたものを、もう一度。簡単な旅ではないけれど。", memory: "三人にも、取り戻したいものがあると知った。" },
        { id: "thanks", label: "「助かった。ありがとう」", hint: "知らない場所で迎えてもらったことに、言葉を返す。", result: "淡い髪の旅人が、卓にあった地図を持ち上げる。見知らぬ者同士だった距離が、少しだけ縮まった。", voice: "淡い髪の旅人", quote: "こちらも、地図を助けてもらったから。", memory: "助けてもらった礼を伝え、互いの助けを確かめた。" }
      ]
    }
  ];

  const sisters = [
    { id: "axion", name: "アクシオン", image: "./assets/illustrations/axion-main.jpg", description: "言葉を選び、あなたの不安に耳を傾けた人。", greeting: "私はアクシオン。急がず、一緒に進みましょう。" },
    { id: "ordina", name: "オルディナ", image: "./assets/illustrations/ordina-main.jpg", description: "まっすぐな声で、あなたの一歩を迎えた人。", greeting: "あたしはオルディナ。よろしく！" },
    { id: "logos", name: "ロゴス", image: "./assets/illustrations/logos-main.jpg", description: "地図を確かめ、次の道筋を探していた人。", greeting: "ロゴス。道筋は、私も確かめる。" }
  ];

  function initialState() { return { version, screen: "intro", index: 0, phase: "choice", answers: [] }; }

  // Accept only a complete, internally consistent prefix. Never render stored text or URLs.
  function validateState(value) {
    if (!value || value.version !== version || !Array.isArray(value.answers) || value.answers.length > scenes.length) return null;
    if (!Number.isInteger(value.index) || value.index < 0 || value.index >= scenes.length) return null;
    if (!["intro", "scene", "ending"].includes(value.screen) || !["choice", "consequence"].includes(value.phase)) return null;
    if (!value.answers.every((id, i) => scenes[i].choices.some(choice => choice.id === id))) return null;
    const count = value.answers.length;
    if (value.screen === "intro" && (count !== 0 || value.index !== 0 || value.phase !== "choice")) return null;
    if (value.screen === "ending" && (count !== scenes.length || value.index !== scenes.length - 1 || value.phase !== "consequence")) return null;
    if (value.screen === "scene" && count !== value.index + (value.phase === "consequence" ? 1 : 0)) return null;
    return { version, screen: value.screen, index: value.index, phase: value.phase, answers: [...value.answers] };
  }
  function getChoice(state, index) { return scenes[index]?.choices.find(choice => choice.id === state.answers[index]) || null; }
  function choose(state, id) {
    if (!validateState(state) || state.screen !== "scene" || state.phase !== "choice" || !scenes[state.index].choices.some(choice => choice.id === id)) return state;
    return { ...state, phase: "consequence", answers: [...state.answers.slice(0, state.index), id] };
  }
  function advance(state) {
    if (!validateState(state)) return initialState();
    if (state.screen === "intro") return { ...state, screen: "scene" };
    if (state.screen !== "scene" || state.phase !== "consequence") return state;
    return state.index === scenes.length - 1 ? { ...state, screen: "ending" } : { ...state, index: state.index + 1, phase: "choice" };
  }
  function back(state) {
    if (!validateState(state)) return initialState();
    if (state.screen === "intro") return state;
    if (state.screen === "ending") return { ...state, screen: "scene", index: scenes.length - 1, phase: "choice", answers: state.answers.slice(0, -1) };
    const index = state.phase === "consequence" ? state.index : state.index - 1;
    return index < 0 ? initialState() : { ...state, index, phase: "choice", answers: state.answers.slice(0, index) };
  }
  function getCarry(state, index) {
    if (index === 1) return getChoice(state, 0)?.memory || "";
    if (index === 2) return getChoice(state, 1)?.memory || "";
    if (index === 3) {
      const purpose = {
        home: "帰り道を探すには、この土地を知る必要がある。三人が地図を開き直す。",
        learn: "リユニエ。その名前を心の中で繰り返しながら、あなたは地図に目を落とす。",
        rest: "席を分けてもらい、少し体が温まった。今なら、三人の手伝いもできそうだ。"
      }[state.answers[2]] || "";
      return purpose + (state.answers[1] === "stone" ? " さっきの小石が、地図の片端を留めている。" : "");
    }
    if (index === 4) return getChoice(state, 3)?.memory || "";
    return "";
  }
  function getEnding(state) {
    if (!validateState(state) || state.answers.length !== scenes.length) return null;
    const first = { light: "灯り", footprints: "足跡", voices: "声" }[state.answers[0]];
    const purpose = { home: "帰り道を探したいという願いは、まだ胸にある。三人も答えを知っているわけではない。それでも、一人で立ち尽くしていた時とは違う。", learn: "リユニエという名前しか知らなかった地図に、今は三人の声と、同じ灯りを囲んだ記憶が重なっている。", rest: "立ち止まって、ひと息つく。その時間があったから、今は次の一歩を考えられる。" }[state.answers[2]];
    return {
      title: "その夜、三姉妹に出会った。",
      paragraphs: [`最初に頼ったのは、${first}だった。その小さな一歩の先で出会った三人が、ようやく名乗る。`, purpose, "あなたが出会ったのは、三人の姉妹だった。彼女たちが何を失い、どこへ向かっているのか。その旅のはじまりを、あなたはまだ知らない。"],
      journal: scenes.map((scene, i) => ({ title: scene.title, memory: getChoice(state, i).memory }))
    };
  }

  return { version, storageKey, scenes, sisters, initialState, validateState, getChoice, choose, advance, back, getCarry, getEnding };
});
