# 观人 · AI 增量导入格式（格式 1 / 数据 Schema 2）

请将我提供的观察整理成下面的 JSON 文件。只输出一个有效 JSON 对象，不要输出 Markdown 围栏、注释、前后解释或尾逗号。不要凭空补写事实、对话、证据或身份；不知道的可选文本用空字符串。示例是虚构数据，生成真实文件时必须整体替换。

## 使用与边界
- 顶层固定为 app: "guanren-incremental", version: 1, data: {...}。
- data 只含 schemaVersion: 2 和 people、events、behaviors、aiAnalyses、judgments 五个数组；都必须提供，无内容用 []。
- 不得加入 trainings、reviews、settings、tools、questions、revision 或其他字段；不能把完整备份或单事件导出直接当作增量文件。
- 每个对象都提供示例中的全部字段。字段名区分大小写，数字保持数字。
- 所有 ID 为 1–100 位英文字母、数字、下划线或连字符。同一集合的 ID 唯一；不同类型可有相同 ID，但建议加 person-/event-/behavior-/ai-/judgment- 前缀。
- 新记录生成稳定唯一的 ID；同一条记录再次输出必须沿用原 ID，不要每次重新随机生成。只有确实新增记录才换 ID。使用我明确提供的现有 ID；不要猜测 UUID。
- 人物 ID 相同优先关联已有档案，档案字段不覆盖。只有姓名相同且 ID 不同时，应用要求我确认同一人或独立人物；文件内同名人物也会提示。
- 同 ID 同内容跳过；仅 createdAt/updatedAt 不同也跳过。同 ID 内容不同或同一事件同一人物有不同的行为记录，会阻止整批导入，须修改文件后重新预览。
- 同事件同人物的完全相同行为即使 ID 不同，也复用原行为并重映射判断引用。其他实体不根据相似正文猜测合并。
- 允许引用本机已有的人物、事件、行为 ID而不重复携带对应对象；否则必须在本文件内提供。所有引用必须存在，且人物必须属于该事件。
- 一个事件可关联多个人物，公共背景只写一次。只关联人物不必创建空行为记录。每个 (eventId,personId) 最多一份行为记录。
- 不会覆盖已有数据；只在预览确认且无冲突后整批写入。训练、复盘、设置、工具、已有问题不变。

## 事实、个人推测与 AI 分析
- events.event 只放我提供的客观事件及原始对话；behaviors.reaction 只放我提供的人物言行。
- behaviors.hypothesis/alternatives/purpose/method/tradeoffs/tendency/supplement 放我自己的分析；不要把你的 AI 回答自动塞进这些字段。
- AI 的解释放 aiAnalyses.body，独立保存；它不自动成为 evidence 或人物档案笔记。
- 新增 behaviors.status 只能为 "pending"。evidence 只能填我确实提供的观察依据，不能伪造；没有则 ""。即便文件声称已有支持，也须导入后由我在应用内手动验证。
- judgments 是我主动选择保存的阶段性认识；未明确选择就用 []，不要自动把所有 AI 推断转为人物判断。
- 新增 judgments.status 只能为 "single"，history 必须 []，lastRevisedDate 必须 ""。新判断不是证实的事实；已有判断只能在应用内修正并留下历史。
- 完整备份恢复仍保留原有验证状态与历史，不受上述新增记录规则影响。

## 通用字段
- dimension 是 0–7 的整数：0 父母与家庭、1 成长经历、2 心理与性格特质、3 为人处事、4 异性交往、5 生活状态与兴趣爱好、6 工作状态、7 缺陷与弱点。
- date/formedDate 为真实有效的 YYYY-MM-DD（年不早于 1900）。不能确定日期时先向我确认。
- createdAt/updatedAt 是 ISO 8601 时间字符串，如 "2026-12-30T04:00:00.000Z"；首次生成可使用我确认的记录时间，重复输出沿用原时间。不要修改事件观察日期来迎合导入日期。
- 单文件最大 30 MB。普通长文本最多 50,000 字符，AI body 最多 500,000 字符。

## people 人物
- id、name（非空，最多 200）、type（"real" 或 "book"）、book（最多 300，无则 ""）、description（最多 5,000，无则 ""）。
- notes：严格八个字符串，顺序与维度一致；没有我明确提供的笔记时全部 ""。
- createdAt、updatedAt。

## events 事件
- id、title（可空，最多 300）、date、source（非空，最多 300）、dimension、event（非空客观事件）。
- personIds：关联人物 ID 数组，可多个，不能重复。不要重复建立同一事件的背景。
- createdAt、updatedAt。

## behaviors 人物行为
- id、eventId、personId：指向事件及其关联人物。
- reaction、hypothesis、alternatives、evidence、purpose、method、tradeoffs、tendency、supplement：九个字符串，未知或没有时为 ""。
- status：新增只允许 "pending"。
- purpose/method/tradeoffs/tendency/supplement 对应为人处事的可选分析；其他维度没有相应内容时置空。
- createdAt、updatedAt。

## aiAnalyses AI 分析
- id、eventId、title（可空，最多 300）、date、personIds、body（非空）。
- personIds 可以 [] 表示整个事件，也可以指向该事件的多个人物。
- body 可以包含基本 Markdown，但不要插入远程资源；HTML/脚本只作为文本。
- createdAt、updatedAt。

## judgments 人物判断
- id、personId、content（非空）、dimension、eventIds、behaviorIds、context、formedDate、status、notes、lastRevisedDate、history、createdAt、updatedAt。
- eventIds 和 behaviorIds 可以 []；非空时必须都属于 personId 对应人物。
- context 写适用情境和时间范围，notes 写补充说明；不清楚则 ""。
- 新增 status="single"，lastRevisedDate=""，history=[]。不能通过增量文件覆盖或改写已有判断历史。

## 完整结构示例（两个虚构人物、两个事件、三份行为、两条 AI 分析、两条手动判断）

{
  "app": "guanren-incremental",
  "version": 1,
  "data": {
    "schemaVersion": 2,
    "people": [
      {
        "id": "demo-person-a",
        "name": "示例人物甲",
        "type": "real",
        "book": "",
        "description": "仅用于格式示例；请替换为你的记录",
        "notes": [
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          ""
        ],
        "createdAt": "2026-12-30T04:00:00.000Z",
        "updatedAt": "2026-12-30T04:00:00.000Z"
      },
      {
        "id": "demo-person-b",
        "name": "示例人物乙",
        "type": "book",
        "book": "虚构示例书",
        "description": "仅用于格式示例；请替换为你的记录",
        "notes": [
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          ""
        ],
        "createdAt": "2026-12-30T04:00:00.000Z",
        "updatedAt": "2026-12-30T04:00:00.000Z"
      }
    ],
    "events": [
      {
        "id": "demo-event-1",
        "title": "讨论借用",
        "date": "2026-12-30",
        "source": "虚构示例，不是真实观察",
        "dimension": 3,
        "event": "甲询问是否可以借用；乙询问归还时间。",
        "personIds": [
          "demo-person-a",
          "demo-person-b"
        ],
        "createdAt": "2026-12-30T04:00:00.000Z",
        "updatedAt": "2026-12-30T04:00:00.000Z"
      },
      {
        "id": "demo-event-2",
        "title": "说明新的安排",
        "date": "2026-12-30",
        "source": "虚构示例，不是真实观察",
        "dimension": 3,
        "event": "甲说明安排变动，并提出一个可选时间。",
        "personIds": [
          "demo-person-a"
        ],
        "createdAt": "2026-12-30T04:00:00.000Z",
        "updatedAt": "2026-12-30T04:00:00.000Z"
      }
    ],
    "behaviors": [
      {
        "reaction": "询问能否借用。",
        "hypothesis": "",
        "alternatives": "",
        "evidence": "",
        "purpose": "",
        "method": "",
        "tradeoffs": "",
        "tendency": "",
        "supplement": "",
        "status": "pending",
        "id": "demo-behavior-a1",
        "eventId": "demo-event-1",
        "personId": "demo-person-a",
        "createdAt": "2026-12-30T04:00:00.000Z",
        "updatedAt": "2026-12-30T04:00:00.000Z"
      },
      {
        "reaction": "询问预计归还时间。",
        "hypothesis": "",
        "alternatives": "",
        "evidence": "",
        "purpose": "",
        "method": "",
        "tradeoffs": "",
        "tendency": "",
        "supplement": "",
        "status": "pending",
        "id": "demo-behavior-b1",
        "eventId": "demo-event-1",
        "personId": "demo-person-b",
        "createdAt": "2026-12-30T04:00:00.000Z",
        "updatedAt": "2026-12-30T04:00:00.000Z"
      },
      {
        "reaction": "说明变化并提出新的时间。",
        "hypothesis": "",
        "alternatives": "",
        "evidence": "",
        "purpose": "",
        "method": "",
        "tradeoffs": "",
        "tendency": "",
        "supplement": "",
        "status": "pending",
        "id": "demo-behavior-a2",
        "eventId": "demo-event-2",
        "personId": "demo-person-a",
        "createdAt": "2026-12-30T04:00:00.000Z",
        "updatedAt": "2026-12-30T04:00:00.000Z"
      }
    ],
    "aiAnalyses": [
      {
        "id": "demo-ai-1",
        "eventId": "demo-event-1",
        "title": "另一种可能解释",
        "date": "2026-12-30",
        "personIds": [
          "demo-person-b"
        ],
        "body": "可能在确认安排；这不是已验证的人物特征。",
        "createdAt": "2026-12-30T04:00:00.000Z",
        "updatedAt": "2026-12-30T04:00:00.000Z"
      },
      {
        "id": "demo-ai-2",
        "eventId": "demo-event-2",
        "title": "仍待观察",
        "date": "2026-12-30",
        "personIds": [],
        "body": "仅凭这个事件不足以判断其长期倾向。",
        "createdAt": "2026-12-30T04:00:00.000Z",
        "updatedAt": "2026-12-30T04:00:00.000Z"
      }
    ],
    "judgments": [
      {
        "id": "demo-judgment-a",
        "personId": "demo-person-a",
        "content": "这两次示例中主动进行了沟通。",
        "dimension": 3,
        "eventIds": [
          "demo-event-1",
          "demo-event-2"
        ],
        "behaviorIds": [
          "demo-behavior-a1",
          "demo-behavior-a2"
        ],
        "context": "仅限本次示例情境，不能推广为稳定性格",
        "formedDate": "2026-12-30",
        "status": "single",
        "notes": "用户主动选择保存的暂时认识；尚待验证",
        "lastRevisedDate": "",
        "history": [],
        "createdAt": "2026-12-30T04:00:00.000Z",
        "updatedAt": "2026-12-30T04:00:00.000Z"
      },
      {
        "id": "demo-judgment-b",
        "personId": "demo-person-b",
        "content": "本次示例中先询问了归还时间。",
        "dimension": 3,
        "eventIds": [
          "demo-event-1"
        ],
        "behaviorIds": [
          "demo-behavior-b1"
        ],
        "context": "仅限本次示例情境，不能推广为稳定性格",
        "formedDate": "2026-12-30",
        "status": "single",
        "notes": "用户主动选择保存的暂时认识；尚待验证",
        "lastRevisedDate": "",
        "history": [],
        "createdAt": "2026-12-30T04:00:00.000Z",
        "updatedAt": "2026-12-30T04:00:00.000Z"
      }
    ]
  }
}

请使用用户实际提供的材料替换示例，再输出纯 JSON。输出前检查所有 ID 引用、数组、字段、日期、状态和 JSON 语法。
