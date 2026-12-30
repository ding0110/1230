// 修改這裡即可更改你的個人服務名稱、項目、價格和預約時間
window.BOOKING_CONFIG = {
  brand: "BlueTime 預約",
  tagline: "把時間留給重要的事",
  owner: "個人服務工作室",
  description: "線上選擇服務與時段，輕鬆完成預約。",
  services: [
    { id: "consult", name: "一對一諮詢", duration: 60, price: 800, description: "依照需求進行個人諮詢。" },
    { id: "lesson", name: "個別教學", duration: 60, price: 1000, description: "依照程度安排教學內容。" },
    { id: "design", name: "專案討論", duration: 45, price: 600, description: "討論需求、方向與執行方式。" }
  ],
  times: ["10:00", "11:00", "13:00", "14:00", "15:00", "16:00", "17:00"]
};
