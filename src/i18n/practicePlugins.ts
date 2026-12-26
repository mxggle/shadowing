const lines = {
  "内置练习插件": ["Built-in practice plugins", "內建練習外掛程式", "内蔵の練習プラグイン", "내장 연습 플러그인"],
  "音高对照": ["Pitch comparison", "音高對照", "音の高さを比較", "음높이 비교"],
  "跨节目听辨": ["Listen across tracks", "跨節目聽辨", "複数の音声で聞き比べる", "여러 음원에서 듣기"],
  "情景课": ["Scene lessons", "情境課", "場面別レッスン", "상황별 수업"],
  "从「跟读」选择角色。听完对方再接话，最后回放整段对话。": [
    "Choose a role under Shadow. Reply to your partner, then play the whole conversation.",
    "從「跟讀」選擇角色。聽完對方再接話，最後重播整段對話。",
    "シャドーイングから役を選びます。相手に返事をして、最後に会話全体を聞きます。",
    "섀도잉에서 역할을 고르세요. 상대방에게 대답한 뒤 대화 전체를 들어 보세요.",
  ],
  "录完一句，在录音卡片切到「音高」，点字听两种读法。": [
    "After recording, switch to Pitch. Click a word to hear it in both voices.",
    "錄完一句，在錄音卡片切到「音高」，點字聽兩種讀法。",
    "録音後に「音の高さ」に切り替え、文字をクリックして両方の声を聞き比べます。",
    "녹음 후 음높이로 전환하고 단어를 눌러 두 목소리를 비교하세요.",
  ],
  "从侧栏搜索当前文件夹的字幕，听同一表达在不同音频里的用法。": [
    "Search the open folder’s subtitles from the sidebar to hear a phrase in different recordings.",
    "從側邊欄搜尋目前資料夾的字幕，聽同一表達在不同音訊裡的用法。",
    "サイドバーから現在のフォルダの字幕を検索し、同じ表現を別の音声で聞き比べます。",
    "사이드바에서 현재 폴더의 자막을 검색해 여러 음원에서 같은 표현을 들어 보세요.",
  ],
  "从侧栏打开自带的英语短对话，离线练习点单、改约和问路。": [
    "Open short English dialogues in the sidebar. Practice ordering, changing plans and asking for directions offline.",
    "從側邊欄開啟內建的英語短對話，離線練習點餐、改約和問路。",
    "サイドバーから英会話を開き、注文や予定の変更、道の尋ね方をオフラインで練習します。",
    "사이드바에서 영어 대화를 열어 주문, 약속 변경, 길 묻기를 오프라인으로 연습하세요.",
  ],
  "在英语情景对话里搜索，比如 to。每段对话取一句，先听，再看原文。": [
    "Search the English scenes. Try “to”. Listen to one example per scene, then reveal the text.",
    "在英語情境對話裡搜尋，例如 to。每段對話取一句，先聽，再看原文。",
    "英会話の中から「to」などを検索。会話ごとに一文ずつ聞いて、原文を表示できます。",
    "영어 상황 대화에서 “to” 등을 검색하세요. 대화마다 한 문장씩 듣고 원문을 확인하세요.",
  ],
  "只搜索当前文件夹的字幕。每个音频取一句，先听，再看原文。": [
    "Search subtitles in this folder. Listen to one example per track, then reveal the text.",
    "只搜尋目前資料夾的字幕。每個音訊取一句，先聽，再看原文。",
    "このフォルダの字幕だけを検索します。各音声から一文ずつ聞いて、原文を表示できます。",
    "현재 폴더의 자막만 검색해요. 음원마다 한 문장씩 듣고 원문을 확인하세요.",
  ],
  "想听的表达": ["Phrase to listen for", "想聽的表達", "聞きたい表現", "듣고 싶은 표현"],
  "输入一个词或短语": ["Enter a word or phrase", "輸入一個詞或片語", "単語やフレーズを入力", "단어나 표현 입력"],
  "搜索": ["Search", "搜尋", "検索", "검색"],
  "正在搜索 {n} / {total}": ["Searching {n} / {total}", "正在搜尋 {n} / {total}", "{n} / {total} 件を検索中", "검색 중 {n} / {total}"],
  "「{query}」出现在 {n} 个音频中": ["“{query}” · Tracks found: {n}", "「{query}」出現在 {n} 個音訊中", "「{query}」を含む音声は {n} 件です", "‘{query}’ 포함 음원 {n}개"],
  "没找到这个表达。试试更短的词，或先给音频加上字幕。": [
    "No matches. Try a shorter phrase or add subtitles to your tracks.",
    "找不到這個表達。試試更短的詞，或先為音訊加上字幕。",
    "見つかりません。短い語句で試すか、音声に字幕を追加してください。",
    "일치하는 표현이 없어요. 더 짧은 표현으로 검색하거나 자막을 추가하세요.",
  ],
  "上一组": ["Previous group", "上一組", "前のグループ", "이전 그룹"],
  "下一组": ["Next group", "下一組", "次のグループ", "다음 그룹"],
  "停止播放": ["Stop playback", "停止播放", "再生を停止", "재생 중지"],
  "听原句": ["Listen to sentence", "聽原句", "原文を聞く", "원문 듣기"],
  "隐藏原句": ["Hide sentence", "隱藏原句", "原文を隠す", "원문 숨기기"],
  "显示原句": ["Reveal sentence", "顯示原句", "原文を表示", "원문 보기"],
};
function entries(index: number) {
  return Object.fromEntries(Object.entries(lines).map(([key, translations]) => [key, translations[index]]));
}

export const practicePlugins = { en: entries(0), "zh-Hant": entries(1), ja: entries(2), ko: entries(3) };
