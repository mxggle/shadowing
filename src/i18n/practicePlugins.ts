const lines = {
  "按需安装插件。部分插件可以运行程序、读写文件，请只安装你信任的插件。": [
    "Install only the plugins you need and trust. Some can run programs and access files.",
    "依需要安裝外掛。部分外掛可以執行程式、讀寫檔案，請只安裝你信任的外掛。",
    "必要なプラグインを選んでください。プログラムの実行やファイルの読み書きができるものもあるため、信頼できるものだけをインストールしてください。",
    "필요한 플러그인만 선택하세요. 프로그램을 실행하거나 파일을 읽고 쓸 수 있으므로 신뢰하는 플러그인만 설치하세요.",
  ],
  "启用": ["Enable", "啟用", "有効にする", "활성화"],
  "停用": ["Disable", "停用", "無効にする", "비활성화"],
  "已停用": ["Disabled", "已停用", "無効", "비활성화됨"],
  "移除": ["Remove", "移除", "削除", "제거"],
  "确认移除": ["Confirm removal", "確認移除", "削除する", "제거 확인"],
  "请先结束录音。": ["Finish recording first.", "請先結束錄音。", "先に録音を終了してください。", "먼저 녹음을 종료하세요."],
  "移除后，练习记录、设置和插件数据都会保留。": [
    "Removing the plugin keeps your practice history, settings and plugin data.",
    "移除後，練習記錄、設定和外掛資料都會保留。",
    "削除しても練習履歴、設定、プラグインのデータは残ります。",
    "제거해도 연습 기록, 설정, 플러그인 데이터는 유지됩니다.",
  ],
  "跨节目听辨": ["Listen across tracks", "跨節目聽辨", "複数の音声で聞き比べる", "여러 음원에서 듣기"],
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
