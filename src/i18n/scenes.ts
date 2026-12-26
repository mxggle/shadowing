const lines = {
  英语情景对话: ["English dialogues", "英語情境對話", "英語の場面別会話", "상황별 영어 대화"],
  返回欢迎页: ["Back to welcome", "返回歡迎頁", "ようこそ画面に戻る", "시작 화면으로 돌아가기"],
  "点咖啡，换一种奶": ["Order coffee and ask for a milk substitute", "點咖啡，換一種奶", "コーヒーを注文してミルクを変える", "커피를 주문하고 우유 바꾸기"],
  和朋友改约午饭时间: ["Reschedule lunch with a friend", "和朋友改約午餐時間", "友達とランチの時間を変更する", "친구와 점심 약속 시간 바꾸기"],
  问清去机场的站台和车票: ["Check the platform and ticket for the airport train", "問清去機場的月臺和車票", "空港行きの電車のホームと切符を確認する", "공항행 열차 승강장과 승차권 확인하기"],
  "选一段对话，点「{practice}」里的「{dialogue}」，选 A 或 B 接话。": [
    "Open a dialogue, then choose {practice} → {dialogue} to play A or B.",
    "選一段對話，點「{practice}」裡的「{dialogue}」，選 A 或 B 接話。",
    "会話を開き、「{practice}」の「{dialogue}」で A 役か B 役を選びます。",
    "대화를 연 뒤 {practice} → {dialogue}에서 A 또는 B 역할을 고르세요.",
  ],
  "选一段对话，按空格播放，或点「{practice}」逐句练习。": [
    "Open a dialogue and press Space to listen, or choose {practice} to practise line by line.",
    "選一段對話，按空白鍵播放，或點「{practice}」逐句練習。",
    "会話を開き、スペースキーで再生するか、「{practice}」で一文ずつ練習します。",
    "대화를 열고 스페이스바로 재생하거나 {practice}에서 한 문장씩 연습하세요.",
  ],
  "没有找到内置对话音频和字幕。": ["The bundled dialogue audio and subtitles couldn’t be found.", "找不到內建的對話音訊和字幕。", "付属の会話音声と字幕が見つかりません。", "기본 제공 대화 음성과 자막을 찾을 수 없어요."],
};

function entries(index: number) {
  return Object.fromEntries(Object.entries(lines).map(([key, translations]) => [key, translations[index]]));
}

export const scenes = { en: entries(0), "zh-Hant": entries(1), ja: entries(2), ko: entries(3) };
