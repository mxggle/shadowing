//! What this plugin says to the user (progress and errors), in the interface
//! language the app tells it ("zh", "zh-Hant", "en", "ja", "ko"; English otherwise).

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Say {
    /// "{k}/{n}": which part is being read.
    Reading,
    Writing,
    Selecting,
    Expressions,
    Practice,
    Try,
    NoExpressions,
    Unreadable,
    Empty,
}

pub fn say(lang: &str, what: Say) -> &'static str {
    use Say::*;
    match (lang, what) {
        ("zh", Reading) => "整理第 {k}/{n} 部分",
        ("zh", Selecting) => "挑选实用表达",
        ("zh", Expressions) => "实用表达",
        ("zh", Practice) => "点击表达回听原句，再试着替换其中一部分。",
        ("zh", Try) => "换个说法",
        ("zh", NoExpressions) => "没有找到能与字幕核对的实用表达。",
        ("zh", Writing) => "写总结和思维导图",
        ("zh", Unreadable) => "AI 的回答读不懂，请再试一次",
        ("zh", Empty) => "字幕是空的",
        ("zh-Hant", Reading) => "整理第 {k}/{n} 部分",
        ("zh-Hant", Selecting) => "挑選實用表達",
        ("zh-Hant", Expressions) => "實用表達",
        ("zh-Hant", Practice) => "點選表達重聽原句，再試著替換其中一部分。",
        ("zh-Hant", Try) => "換個說法",
        ("zh-Hant", NoExpressions) => "沒有找到能與字幕核對的實用表達。",
        ("zh-Hant", Writing) => "寫總結和心智圖",
        ("zh-Hant", Unreadable) => "AI 的回答讀不懂，請再試一次",
        ("zh-Hant", Empty) => "字幕是空的",
        ("ja", Reading) => "{k}/{n} 番目のパートを整理中",
        ("ja", Selecting) => "使える表現を選んでいます",
        ("ja", Expressions) => "使える表現",
        ("ja", Practice) => "表現をクリックして元の文を聞き、一部を入れ替えて言ってみましょう。",
        ("ja", Try) => "言い換え例",
        ("ja", NoExpressions) => "字幕と一致する練習用の表現が見つかりませんでした。",
        ("ja", Writing) => "まとめとマインドマップを作成中",
        ("ja", Unreadable) => "AI の返答を読み取れませんでした。もう一度お試しください",
        ("ja", Empty) => "字幕が空です",
        ("ko", Reading) => "{k}/{n}번째 부분 정리 중",
        ("ko", Selecting) => "유용한 표현을 고르는 중",
        ("ko", Expressions) => "유용한 표현",
        ("ko", Practice) => "표현을 클릭해 원래 문장을 듣고 일부를 바꿔 말해 보세요.",
        ("ko", Try) => "응용 예시",
        ("ko", NoExpressions) => "자막과 일치하는 연습 표현을 찾지 못했습니다.",
        ("ko", Writing) => "요약과 마인드맵 작성 중",
        ("ko", Unreadable) => "AI의 답변을 읽을 수 없습니다. 다시 시도해 주세요",
        ("ko", Empty) => "자막이 비어 있습니다",
        (_, Reading) => "Going through part {k} of {n}",
        (_, Selecting) => "Choosing expressions",
        (_, Expressions) => "Expressions to practice",
        (_, Practice) => "Click an expression to replay its line, then try the variation.",
        (_, Try) => "Try",
        (_, NoExpressions) => "No suitable expressions could be matched to the subtitles.",
        (_, Writing) => "Writing the summary and mind map",
        (_, Unreadable) => "Couldn't read the AI's answer. Try again.",
        (_, Empty) => "The subtitles are empty",
    }
}

/// "整理第 2/5 部分".
pub fn reading(lang: &str, k: usize, n: usize) -> String {
    say(lang, Say::Reading)
        .replace("{k}", &k.to_string())
        .replace("{n}", &n.to_string())
}
