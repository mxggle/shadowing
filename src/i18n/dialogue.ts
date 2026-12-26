const lines = {
  接话对练: ["Role-play", "接話對練", "ロールプレイ", "역할 대화"],
  "选一个角色，听对方说，轮到你时接话": ["Pick a role, listen and reply on your turn", "選一個角色，聽對方說，輪到你時接話", "役を選び、相手の声を聞いて返事をします", "역할을 고르고 상대방의 말을 듣고 대답하세요"],
  起始句: ["First line", "起始句", "最初の文", "첫 문장"],
  结束句: ["Last line", "結束句", "最後の文", "마지막 문장"],
  "我演 {role}": ["I’ll play {role}", "我演 {role}", "{role} 役", "{role} 역할"],
  "已按说话人分配。点一句可以换角色。": ["Roles follow the speakers. Click a line to change its role.", "已按說話者分配。點一句可以換角色。", "話者ごとに割り当てました。文をクリックして役を変更できます。", "화자별로 배정했어요. 문장을 클릭하면 역할을 바꿀 수 있어요."],
  "暂按 A、B 交替。点一句可以换角色。": ["Lines alternate between A and B. Click a line to change its role.", "暫按 A、B 交替。點一句可以換角色。", "A、B 交互です。文をクリックして役を変更できます。", "A, B 순서로 번갈아 말해요. 문장을 클릭하면 역할을 바꿀 수 있어요."],
  "双方都需要至少一句台词。": ["Give each side at least one line.", "雙方都需要至少一句臺詞。", "両方に少なくとも一文ずつ割り当ててください。", "양쪽에 대사를 한 문장 이상 배정하세요."],
  "轮到你时点录音，直接接话。每句单独保存。": ["On your turn, press Record and reply right away. Each take is saved separately.", "輪到你時點錄音，直接接話。每句單獨儲存。", "自分の番で録音を押し、すぐに返事をしてください。一文ずつ保存されます。", "내 차례에 녹음을 누르고 바로 대답하세요. 한 문장씩 저장돼요."],
  看台词: ["Show line", "看臺詞", "セリフを見る", "대사 보기"],
  对方: ["Partner", "對方", "相手", "상대방"],
  再录这句: ["Record again", "再錄這句", "録り直す", "다시 녹음"],
  回放整段对话: ["Replay conversation", "回放整段對話", "会話を再生", "대화 전체 재생"],
  重选角色: ["Change roles", "重選角色", "役を選び直す", "역할 다시 선택"],
  "这句没能播完，请重试。": ["This line didn’t finish playing. Try again.", "這句沒能播完，請重試。", "最後まで再生できませんでした。もう一度お試しください。", "이 문장을 끝까지 재생하지 못했어요. 다시 시도하세요."],
  "对练完成": ["Conversation complete", "對練完成", "会話が終わりました", "대화 완료"],
  "再听对方": ["Hear partner again", "再聽對方", "相手の声をもう一度聞く", "상대방 다시 듣기"],
};

function entries(index: number) {
  return Object.fromEntries(Object.entries(lines).map(([key, translations]) => [key, translations[index]]));
}

export const dialogue = { en: entries(0), "zh-Hant": entries(1), ja: entries(2), ko: entries(3) };
