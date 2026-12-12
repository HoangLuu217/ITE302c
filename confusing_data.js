window.ITE302C_CONFUSING = {
  version: 2,
  tiers: {
    1: {
      label: "Mức 1 · Khác vài chữ & Bẫy chéo đáp án",
      shortLabel: "Khác vài chữ & Bẫy chéo",
      desc: "Các cặp/bộ câu hỏi chỉ đổi 1–2 từ khóa, đảo vế, hoặc dùng chung/bẫy chéo bộ đáp án nhau."
    },
    2: {
      label: "Mức 2 · Cùng khung đề & Chung bộ lựa chọn",
      shortLabel: "Cùng khung & Chung bộ",
      desc: "Các cụm câu hỏi dùng chung khung đề, chung bộ 4 phương án, hoặc bẫy đảo chủ ngữ rất dễ đọc lướt."
    }
  },
  groups: [
    // ==================== TIER 1: KHÁC VÀI CHỮ & BẪY CHÉO ĐÁP ÁN (25 NHÓM) ====================
    {
      id: "G01",
      tier: 1,
      badge: "Khác đúng 1 chữ",
      title: "Basic vs Learning vs Complex Learning Algorithm",
      tip: "Khác đúng 1 chữ \"complex\"! Không có \"complex\" → basic (input → output) vs learning (dùng output cho next input; Q030 thử 10 cách sort lấy best fit cho 100 input sau = learning algorithm). Có \"complex\" → basic có số lựa chọn tối ưu cố định (set choices), còn complex tự do tìm model riêng.",
      items: [
        {
          cid: "Q036",
          role: "Basic vs Learning",
          diffWords: ["basic and learning"],
          ansWords: ["takes an input and gets an output", "uses the output on the next input"],
          note: "Không có chữ complex → output dùng lại cho next input"
        },
        {
          cid: "Q087",
          role: "Basic vs Complex Learning",
          diffWords: ["basic and complex learning"],
          ansWords: ["set amount of choices", "freedom to find its own model"],
          note: "Có chữ complex → set choices vs tự do tìm model"
        },
        {
          cid: "Q030",
          role: "Ví dụ Learning Algorithm",
          diffWords: ["tries 10 different sorting techniques", "uses the best fit on the next 100 inputs"],
          ansWords: ["learning algorithm"],
          note: "Lấy kết quả tối ưu nhất áp cho 100 input tiếp theo → learning algorithm"
        }
      ]
    },
    {
      id: "G02",
      tier: 1,
      badge: "Chung 4 đáp án · Bẫy chéo",
      title: "Stakeholders (Code of Ethics): External vs Internal vs Không áp dụng",
      tip: "Cả 3 câu xoay quanh cùng 1 nhóm 4 đối tượng! External (bên ngoài) = Regulators; Internal (nội bộ) = Designers (cùng Developers, Business managers); còn nhóm KHÔNG áp dụng Code of Ethics (not be applicable) = Data subjects.",
      items: [
        {
          cid: "Q192",
          role: "External (Bên ngoài)",
          diffWords: ["external stakeholders"],
          ansWords: ["Regulators"],
          note: "External → Regulators (Designers nằm làm nhiễu)"
        },
        {
          cid: "Q348",
          role: "Internal (Nội bộ)",
          diffWords: ["internal stakeholders"],
          ansWords: ["Designers"],
          note: "Internal → Designers (Regulators, Data subjects nằm làm nhiễu)"
        },
        {
          cid: "Q055",
          role: "NOT applicable (Không áp dụng)",
          diffWords: ["not be applicable"],
          ansWords: ["Data subjects"],
          note: "Code of ethics áp dụng cho đội ngũ nội bộ (Developers, Designers, Business managers), KHÔNG áp dụng cho Data subjects"
        }
      ]
    },
    {
      id: "G03",
      tier: 1,
      badge: "Chung 100% 4 đáp án",
      title: "False Negative vs True Positive (Predictive Model)",
      tip: "Cả 2 câu dùng y hệt 4 phương án A/B/C/D! Mẹo đọc ngược từ sau ra trước: chữ sau (negative/positive) = predicted; chữ trước là True → thực tế khớp dự đoán, False → thực tế ngược dự đoán.",
      items: [
        {
          cid: "Q028",
          role: "False Negative",
          diffWords: ["false negative"],
          ansWords: ["predicted result was negative", "actual result was positive"],
          note: "Dự đoán Âm (negative), nhưng là Sai (false) → Thực tế Dương (positive)"
        },
        {
          cid: "Q086",
          role: "True Positive",
          diffWords: ["true positive"],
          ansWords: ["predicted result was positive", "actual result was positive"],
          note: "Dự đoán Dương (positive), và Đúng (true) → Thực tế Dương (positive)"
        }
      ]
    },
    {
      id: "G04",
      tier: 1,
      badge: "Bộ 3 giai đoạn · Bẫy chéo",
      title: "Predictive Model: Develop vs Training vs Deployment",
      tip: "Nhớ chuỗi 3 giai đoạn: Develop = chọn loại thuật toán + làm sạch/định dạng dữ liệu → Training = tinh chỉnh trên tập con (subset) để giảm error rate → Deployment = dự đoán thực tế (real-life) và theo dõi accuracy.",
      items: [
        {
          cid: "Q355",
          role: "1. Develop phase",
          diffWords: ["develop phase"],
          ansWords: ["specify the type of algorithm", "cleaned/formatted"],
          note: "Develop = chọn thuật toán & clean/format data"
        },
        {
          cid: "Q096",
          role: "2. Training phase",
          diffWords: ["training phase"],
          ansWords: ["subset of data", "lower error rate"],
          note: "Training = chỉnh model trên subset, giảm error rate"
        },
        {
          cid: "Q324",
          role: "3. Deployment phase",
          diffWords: ["deployment phase"],
          ansWords: ["real-life predictions", "monitoring"],
          note: "Deployment = chạy dự đoán real-life & giám sát"
        }
      ]
    },
    {
      id: "G05",
      tier: 1,
      badge: "Cùng khung · 3 đối tượng",
      title: "Truyền thông rủi ro: Organization vs Individual vs Pitfalls (Org & Society)",
      tip: "Nhìn kỹ đối tượng & chiều hỏi! Strategies + Organization (Chọn 2) → multiple formats + real time; Strategies + Individual (Chọn 2) → proactive + input; Pitfalls + Organization (Chọn 2) → disjointed message + flow of messaging; Pitfall + Society (Chọn 1, suspicion) → fear of technology not completely known.",
      items: [
        {
          cid: "Q080",
          role: "Chiến lược · Organization",
          diffWords: ["useful strategies", "to the organization"],
          ansWords: ["multiple formats", "real time"],
          note: "Tổ chức → multiple formats + real time"
        },
        {
          cid: "Q081",
          role: "Chiến lược · Individual",
          diffWords: ["useful strategies", "to the individual"],
          ansWords: ["proactively rather than reactively", "input into the process"],
          note: "Cá nhân → proactive + cảm giác có tiếng nói (input)"
        },
        {
          cid: "Q321",
          role: "Cạm bẫy · Organization",
          diffWords: ["pitfalls", "to the organization"],
          ansWords: ["disjointed message", "flow of messaging"],
          note: "Pitfalls (tổ chức) → thông điệp rời rạc + bỏ qua flow"
        },
        {
          cid: "Q240",
          role: "Cạm bẫy · Society (Suspicion)",
          diffWords: ["suspicion", "pitfall", "to society"],
          ansWords: ["fear of some technology", "not completely known"],
          note: "Pitfall (xã hội) → sự nghi ngại xuất phát từ nỗi sợ công nghệ chưa hiểu rõ"
        }
      ]
    },
    {
      id: "G06",
      tier: 1,
      badge: "All vs Some · Bẫy chéo",
      title: "General AI vs Narrow AI vs Superintelligence",
      tip: "Vượt con người ở MỌI tác vụ (all tasks) = General AI; chỉ ở MỘT SỐ tác vụ xác định (some defined task) = Narrow AI; siêu việt dự đoán chính xác từng người nhiễm trước cả ca đầu tiên = Superintelligence.",
      items: [
        {
          cid: "Q197",
          role: "All tasks",
          diffWords: ["all tasks"],
          ansWords: ["General AI"],
          note: "Mọi tác vụ → General AI"
        },
        {
          cid: "Q342",
          role: "Some defined task",
          diffWords: ["some defined task"],
          ansWords: ["Narrow AI"],
          note: "Tác vụ xác định → Narrow AI (General AI nằm làm bẫy)"
        },
        {
          cid: "Q088",
          role: "Vượt xa mọi khả năng",
          diffWords: ["before the first case occurs"],
          ansWords: ["Superintelligence"],
          note: "Dự đoán chính xác trước ca đầu tiên → Superintelligence"
        }
      ]
    },
    {
      id: "G07",
      tier: 1,
      badge: "Trái nghĩa",
      title: "Optimistic vs Pessimist View of General AI",
      tip: "Optimistic (lạc quan) xem General AI như tiện ích công cộng (utility — như điện, nước). Pessimist (bi quan) mô tả kịch bản \"winner take all\" (kẻ thắng gom hết — cẩn thận bẫy \"potential extinction event\"!).",
      items: [
        {
          cid: "Q142",
          role: "Optimistic (Lạc quan)",
          diffWords: ["optimistic view"],
          ansWords: ["utility"],
          note: "Lạc quan → utility"
        },
        {
          cid: "Q033",
          role: "Pessimist (Bi quan)",
          diffWords: ["pessimist view"],
          ansWords: ["winner take all"],
          note: "Bi quan → winner take all (không chọn extinction event)"
        }
      ]
    },
    {
      id: "G08",
      tier: 1,
      badge: "Khác 1 chữ · Chung nhiễu",
      title: "Cultural Reflection vs Empirical Reflection",
      tip: "Hai câu dùng chung tới 2 phương án nhiễu! Cultural reflection = thiên kiến văn hóa/lịch sử xã hội (chọn 1 nhóm nhân khẩu học ít hơn). Empirical reflection = giới hạn thực nghiệm vật lý trong dữ liệu mẫu (nhầm ảnh con chó với ảnh chụp tấm ảnh con chó).",
      items: [
        {
          cid: "Q297",
          role: "Cultural reflection",
          diffWords: ["cultural reflection"],
          ansWords: ["one demographic less often", "historical representation"],
          note: "Cultural → thiên vị nhân khẩu học do lịch sử"
        },
        {
          cid: "Q385",
          role: "Empirical reflection",
          diffWords: ["empirical reflection"],
          ansWords: ["photo of a dog", "photo of a photo of a dog"],
          note: "Empirical → ảnh con chó vs ảnh chụp lại ảnh con chó"
        }
      ]
    },
    {
      id: "G09",
      tier: 1,
      badge: "Con số % · Bẫy chéo 85%",
      title: "Tỉ lệ % Frameworks: Transparency (85%) vs Privacy (99%)",
      tip: "85% nằm ngay trong đáp án nhiễu của câu Privacy! Nhớ nhanh 2 mốc: Transparency = 85%, còn Privacy (core tenet) = 99% (gần như mọi khung đạo đức đều có).",
      items: [
        {
          cid: "Q044",
          role: "Transparency",
          diffWords: ["transparency"],
          ansWords: ["85%"],
          note: "Transparency → 85%"
        },
        {
          cid: "Q175",
          role: "Privacy",
          diffWords: ["privacy"],
          ansWords: ["99%"],
          note: "Privacy → 99% (85% là phương án nhiễu B!)"
        }
      ]
    },
    {
      id: "G10",
      tier: 1,
      badge: "Đảo ngược 180°",
      title: "Fairness (bảo vệ Group, hại Individual) ↔ Differential Privacy (ngược lại)",
      tip: "Cặp đảo ngược cực dễ lộn! Fairness bảo vệ GROUPS nhưng vẫn có thể gây hại INDIVIDUALS bên trong. Ngược lại, Differential Privacy (ví dụ Strava) bảo vệ INDIVIDUALS nhưng vẫn có thể gây hại GROUPS (lộ vị trí cả căn cứ).",
      items: [
        {
          cid: "Q261",
          role: "Fairness: Group → hại Individual",
          diffWords: ["Fairness in machine learning", "protect groups"],
          ansWords: ["individuals within those groups"],
          note: "Bảo vệ nhóm → vẫn có thể hại cá nhân trong nhóm"
        },
        {
          cid: "Q391",
          role: "Diff. Privacy: Individual → hại Group",
          diffWords: ["differential privacy", "protect individuals"],
          ansWords: ["groups"],
          note: "Bảo vệ cá nhân → vẫn có thể hại cả nhóm (Strava)"
        }
      ]
    },
    {
      id: "G11",
      tier: 1,
      badge: "Trái chiều NOT / HAVING",
      title: "Văn hóa đạo đức: Rủi ro khi KHÔNG có vs Lợi ích khi CÓ",
      tip: "Đọc kỹ chữ \"not\"! Risk of NOT having (không có văn hóa đạo đức) → nhân viên xung đột nhận thức (cognitive dissonance). Benefit of HAVING (có văn hóa đạo đức) → nhân viên cảm thấy trách nhiệm & trung thành (responsibility and loyalty).",
      items: [
        {
          cid: "Q159",
          role: "Risk of NOT having",
          diffWords: ["risk of not having"],
          ansWords: ["cognitive dissonance"],
          note: "Không có → cognitive dissonance"
        },
        {
          cid: "Q331",
          role: "Benefit of HAVING",
          diffWords: ["potential benefit of having"],
          ansWords: ["responsibility and loyalty"],
          note: "Có → responsibility and loyalty"
        }
      ]
    },
    {
      id: "G12",
      tier: 1,
      badge: "Chung 3 đáp án",
      title: "Accuracy Guidelines: No Correlating Data vs Domain Expertise",
      tip: "Hai câu dùng chung gần như toàn bộ 4 lựa chọn! Thấy ví dụ \"City + State\" làm 2 cột tách rời (dữ liệu tương quan lẫn nhau) → No correlating data. Thấy sau khi clean data cần đảm bảo model nhìn đúng bản chất bài toán → Domain expertise.",
      items: [
        {
          cid: "Q146",
          role: "City + State tách cột",
          diffWords: ["City + State", "violate", "accuracy guideline"],
          ansWords: ["No correlating data"],
          note: "City đã suy ra State → vi phạm No correlating data"
        },
        {
          cid: "Q254",
          role: "Nhìn đúng bài toán",
          diffWords: ["Once a dataset has been cleaned", "accuracy guideline", "looking at the problem correctly"],
          ansWords: ["Domain expertise"],
          note: "Hiểu đúng ngữ cảnh bài toán → Domain expertise"
        }
      ]
    },
    {
      id: "G13",
      tier: 1,
      badge: "Chọn 2 vs Chọn 3",
      title: "Risk Management Tasks: Fundamental (2) vs Overall Process (3)",
      tip: "Cẩn thận số lượng đáp án! Câu \"fundamental tasks\" (Select two) → Identification + Mitigation. Câu \"overall process\" (Select three) → Identification + Analysis + Mitigation (luôn loại \"Elimination\" vì không thể triệt tiêu 100% rủi ro).",
      items: [
        {
          cid: "Q001",
          role: "Chọn 2 (Fundamental)",
          diffWords: ["fundamental risk management tasks", "Select two"],
          ansWords: ["Mitigation", "Identification"],
          note: "Chọn 2: Identification & Mitigation"
        },
        {
          cid: "Q073",
          role: "Chọn 3 (Overall process)",
          diffWords: ["overall risk management process", "Select three"],
          ansWords: ["Mitigation", "Analysis", "Identification"],
          note: "Chọn 3: thêm Analysis, loại Elimination"
        }
      ]
    },
    {
      id: "G14",
      tier: 1,
      badge: "Bẫy chéo Red/White & ROE",
      title: "Penetration Testing: Red Team vs White Team vs Rules of Engagement (ROE)",
      tip: "Red team = phe tấn công giả lập (simulated attacks). Phe giám sát/điều phối đảm bảo tuân thủ luật chơi ROE (oversees & adherence to ROE) = White team. Còn nội dung trong ROE (Select two) = hệ thống nào được phép nhắm mục tiêu + phương pháp tấn công hợp lệ.",
      items: [
        {
          cid: "Q255",
          role: "Red team",
          diffWords: ["red team"],
          ansWords: ["conduct the simulated attacks"],
          note: "Red team = thực hiện tấn công giả lập"
        },
        {
          cid: "Q314",
          role: "Oversees ROE → White team",
          diffWords: ["oversees", "rules of engagement (ROE)"],
          ansWords: ["White team"],
          note: "Giám sát & giữ luật ROE = White team"
        },
        {
          cid: "Q393",
          role: "Nội dung trong ROE (Chọn 2)",
          diffWords: ["penetration test rules of engagement (ROE)", "Select two"],
          ansWords: ["What systems may be targeted", "What methods of attack are legitimate"],
          note: "ROE quy định rõ mục tiêu được test & phương pháp tấn công hợp lệ"
        }
      ]
    },
    {
      id: "G15",
      tier: 1,
      badge: "Bẫy chéo Recall / Accuracy",
      title: "Đánh giá mô hình: Cost Function, MSE/RMSE (Hồi quy) vs Recall (Phân loại)",
      tip: "Hồi quy tuyến tính (Linear regression) → dùng Cost function (Q337), cụ thể là MSE & RMSE (Q292, loại Accuracy & Recall!). Ngược lại, bài toán phân loại mất cân bằng rủi ro cực cao như sập cầu (Q129) → chọn Recall để không bỏ sót ca nguy hiểm (tránh bẫy Accuracy/Precision).",
      items: [
        {
          cid: "Q337",
          role: "Linear Regression · Nhóm chỉ số",
          diffWords: ["metrics", "linear regression"],
          ansWords: ["Cost function"],
          note: "Linear regression dùng Cost function (loại Accuracy, ROC)"
        },
        {
          cid: "Q292",
          role: "Linear Regression · 2 hàm cụ thể",
          diffWords: ["cost functions", "linear regression", "Select two"],
          ansWords: ["Mean squared error (MSE)", "Root mean squared error (RMSE)"],
          note: "2 cost functions cụ thể: MSE & RMSE (Recall là nhiễu D!)"
        },
        {
          cid: "Q129",
          role: "Classification · Tránh bỏ sót (4 đề)",
          diffWords: ["classify whether or not a bridge is likely to collapse", "minimizing bridge collapse"],
          ansWords: ["Recall"],
          note: "Phân loại mất cân bằng + hậu quả nghiêm trọng → chọn Recall"
        }
      ]
    },
    {
      id: "G16",
      tier: 1,
      badge: "Thuận / Cập nhật / Hỏi ngược",
      title: "Code of Ethics: Ít áp dụng vs Triển khai vs Cập nhật vs Lý do SAI khi pilot",
      tip: "Bộ 4 cực dễ nhầm chiều hỏi! Q052 ít áp dụng (thiếu rõ ràng + thiếu nhận thức); Q058 lý do triển khai (thúc đẩy hành vi đạo đức + nhất quán); Q111 lý do cập nhật định kỳ (nắm bắt rủi ro đạo đức thay đổi — LOẠI nhiễu B mang tính hình thức!); Q161 HỎI NGƯỢC \"problematic reason\" → mới CHỌN lý do hình thức (demonstrates the seriousness).",
      items: [
        {
          cid: "Q052",
          role: "Nguyên nhân ít áp dụng",
          diffWords: ["causes of the limited adoption"],
          ansWords: ["Lack of clarity", "Lack of awareness"],
          note: "Limited adoption → Lack of clarity + Lack of awareness"
        },
        {
          cid: "Q058",
          role: "Lý do triển khai",
          diffWords: ["reasons to design, develop, and deploy"],
          ansWords: ["compels employees", "consistency"],
          note: "Reasons to deploy → compels employees + consistency"
        },
        {
          cid: "Q111",
          role: "Lý do cập nhật định kỳ",
          diffWords: ["reason to periodically update a code of ethics"],
          ansWords: ["capture the evolving nature of the ethical risks"],
          note: "Hỏi lý do ĐÚNG → nắm bắt rủi ro phát sinh (LOẠI bẫy B \"signals that you care\")"
        },
        {
          cid: "Q161",
          role: "Bẫy hỏi ngược (Problematic)",
          diffWords: ["problematic reason to pilot"],
          ansWords: ["demonstrates the seriousness"],
          note: "Hỏi lý do CÓ VẤN ĐỀ → chọn lý do làm màu \"demonstrates the seriousness\""
        }
      ]
    },
    {
      id: "G17",
      tier: 1,
      badge: "Khác đúng 1 chữ",
      title: "Privacy by Design vs Ethics by Design",
      tip: "Q002 và Q236 giống nhau 87%, chỉ đổi đúng 1 chữ \"privacy\" ↔ \"ethics\"! Cả hai đều tích hợp ngay từ đầu (from the start / initial design stage). Ở Q236 cẩn thận bẫy D (IEEE's Ethically Aligned Design); ở Q323 (Chọn 2) nhớ: xuyên suốt vòng đời + chủ động (proactive, not reactive).",
      items: [
        {
          cid: "Q002",
          role: "Privacy by design (Định nghĩa)",
          diffWords: ["\"privacy by design\""],
          ansWords: ["Privacy considerations integrated from the start"],
          note: "Privacy by design = tích hợp bảo vệ quyền riêng tư ngay từ đầu"
        },
        {
          cid: "Q323",
          role: "Privacy by design (Chọn 2)",
          diffWords: ["key principles of privacy by design", "Select two"],
          ansWords: ["throughout the project lifecycle", "proactive", "not reactive"],
          note: "Xuyên suốt vòng đời dự án + chủ động phòng ngừa (proactive)"
        },
        {
          cid: "Q236",
          role: "Ethics by design (Định nghĩa)",
          diffWords: ["\"ethics by design\""],
          ansWords: ["ethics is considered from the initial design stage"],
          note: "Cân nhắc đạo đức từ giai đoạn thiết kế ban đầu (tránh bẫy IEEE!)"
        },
        {
          cid: "Q109",
          role: "Ethics-by-design (Mục đích)",
          diffWords: ["purpose of ethics-by-design"],
          ansWords: ["embed ethical principles from the start"],
          note: "Gắn nguyên tắc đạo đức ngay từ đầu"
        }
      ]
    },
    {
      id: "G18",
      tier: 1,
      badge: "Bẫy chéo less competition",
      title: "Black-box vs Explainable Model & Đánh giá Black-box vs Word2Vec",
      tip: "Bẫy chéo siêu độc ở Q403 ↔ Q285! \"Less competition\" là lợi ích doanh nghiệp thấy ở BLACK BOX (Q403), nhưng lại nằm làm bẫy C ở câu Explainable model (Q285 → đáp án là recruiting leverage!). Còn cặp kiểm tra: Black box thường chỉ đổi input xem output (Q045), riêng Word2Vec lợi thế hơn vì tiếp cận được training data (Q372).",
      items: [
        {
          cid: "Q403",
          role: "Black box → Less competition",
          diffWords: ["less competition as a benefit"],
          ansWords: ["black box"],
          note: "Ít cạnh tranh (khó bị sao chép) → black box"
        },
        {
          cid: "Q285",
          role: "Explainable → Recruiting leverage",
          diffWords: ["benefit of an explainable model"],
          ansWords: ["recruiting leverage"],
          note: "Explainable → lợi thế tuyển dụng (less competition là nhiễu C!)"
        },
        {
          cid: "Q045",
          role: "Đánh giá Black box thường",
          diffWords: ["evaluate the fairness of existing black box models"],
          ansWords: ["Change inputs, evaluate outputs"],
          note: "Không chạm được vào training data → đổi inputs, xem outputs"
        },
        {
          cid: "Q372",
          role: "Sửa Word2Vec vs Black box",
          diffWords: ["fixing the Word2Vec model", "over a traditional black box model"],
          ansWords: ["access to the training data"],
          note: "Word2Vec có lợi thế hơn black box thường vì truy cập được training data"
        }
      ]
    },
    {
      id: "G19",
      tier: 1,
      badge: "Bẫy 1 chữ Accurate vs Precise",
      title: "Ethical Models: Accurate, Fair & Explainable (Đừng nhầm Precise!)",
      tip: "Cả Q029 (ra tới 6 đề!) và Q400 đều nhồi chữ \"precise\" vào các phương án nhiễu — riêng Q400 đáp án C và D chỉ khác đúng 1 chữ \"precise\" vs \"accurate\"! Nhớ bộ 3 bất di bất dịch: ACCURATE · FAIR · EXPLAINABLE (không bao giờ chọn precise!).",
      items: [
        {
          cid: "Q029",
          role: "Ethical predictive model (6 đề!)",
          diffWords: ["goals for building an ethical predictive model"],
          ansWords: ["accurate, fair and explainable"],
          note: "Loại hết các phương án có chữ \"precise\""
        },
        {
          cid: "Q400",
          role: "Ethical models (C vs D khác 1 chữ)",
          diffWords: ["Ethical models are"],
          ansWords: ["accurate, explainable, and fair"],
          note: "Cẩn thận bẫy C \"precise, explainable, and fair\" → chọn D accurate!"
        }
      ]
    },
    {
      id: "G20",
      tier: 1,
      badge: "Bẫy chéo Pareto",
      title: "Pareto Efficiency vs No Free Lunch Theorem vs Pareto Curve",
      tip: "\"Pareto efficiency\" là đáp án đúng của Q238 (không thể phân bổ lại để 1 người tốt hơn mà không làm người khác tệ đi), nhưng lại nằm làm bẫy B trong Q379 (mọi model có cùng error rate trung bình trên mọi phân phối → No free lunch theorem!). Còn trục X,Y của Pareto curve (Q257) là Error rate & Rejection rate.",
      items: [
        {
          cid: "Q238",
          role: "Phân bổ nguồn lực → Pareto",
          diffWords: ["resources cannot be reallocated"],
          ansWords: ["Pareto efficiency"],
          note: "Tối ưu nguồn lực không làm ai tệ đi → Pareto efficiency"
        },
        {
          cid: "Q379",
          role: "Cùng error rate → No free lunch",
          diffWords: ["same error rate when averaged over all possible data generating distributions"],
          ansWords: ["no free lunch"],
          note: "Định lý error rate trung bình bằng nhau → no free lunch (pareto efficiency là nhiễu B!)"
        },
        {
          cid: "Q257",
          role: "Trục X,Y Pareto curve",
          diffWords: ["plot on the X,Y axis", "Pareto curve"],
          ansWords: ["Error rate, rejection rate"],
          note: "Trục X,Y của đường cong Pareto = Error rate, rejection rate"
        }
      ]
    },
    {
      id: "G21",
      tier: 1,
      badge: "Chung 3/4 đáp án",
      title: "K-anonymity & Netflix Prize Re-identification",
      tip: "Q290 và Q381 dùng chung y hệt 3/4 phương án (multiple datasets, database leaks, sensitive columns) — và cả 2 đều chọn MULTIPLE DATASETS! Chú ý k-anonymity nằm làm nhiễu A ở Q290; còn định nghĩa k-anonymity (Q007) là không thể phân biệt với ít nhất K cá nhân khác trong cùng dataset.",
      items: [
        {
          cid: "Q290",
          role: "Netflix Prize scandal",
          diffWords: ["Netflix Prize privacy scandal", "reidentification"],
          ansWords: ["multiple datasets"],
          note: "Ghép dữ liệu Netflix với IMDb → multiple datasets (k-anonymity là nhiễu A!)"
        },
        {
          cid: "Q381",
          role: "Nhược điểm k-anonymity",
          diffWords: ["major downside to k-anonymity", "re-identification"],
          ansWords: ["multiple datasets"],
          note: "Điểm yếu của k-anonymity cũng là tái định danh qua multiple datasets"
        },
        {
          cid: "Q007",
          role: "Định nghĩa K-anonymity",
          diffWords: ["K-anonymity in a dataset is achieved"],
          ansWords: ["distinguished from at least K individuals"],
          note: "Không phân biệt được với ít nhất K cá nhân trong cùng dataset (tránh bẫy B \"in K datasets\")"
        }
      ]
    },
    {
      id: "G22",
      tier: 1,
      badge: "Bẫy chéo BIA ↔ EIA ↔ Lessons",
      title: "Business Impact Assessment (BIA) vs Ethical Impact Assessment (EIA) vs Lessons Learned",
      tip: "Ba khái niệm đan bẫy chéo nhau! BIA (Q235, Q024) = dự đoán gián đoạn kinh doanh & kế hoạch phục hồi (nhiễu C của Q235 chính là mô tả của EIA!), khi làm BIA cần hỏi nhân viên tuyến đầu vì họ có nhiều institutional knowledge (Q018). EIA (Q256) = tập trung phòng ngừa vấn đề tương lai (preventing future problems — tránh bẫy D causes of future errors!). Hỏi về lỗi kiểm soát chất lượng (quality control) → Lessons learned report (Q084, BIA nằm làm nhiễu A!).",
      items: [
        {
          cid: "Q235",
          role: "Mục đích BIA (4 đề)",
          diffWords: ["purpose of a business impact assessment (BIA)"],
          ansWords: ["predict business interruptions", "develop recovery strategies"],
          note: "BIA = gián đoạn kinh doanh & chiến lược phục hồi (nhiễu C là bẫy EIA)"
        },
        {
          cid: "Q024",
          role: "BIA trong Risk Management",
          diffWords: ["purpose of a business impact assessment in the risk management process"],
          ansWords: ["consequences of disruptions", "plan recovery strategies"],
          note: "Đánh giá hậu quả gián đoạn & lập kế hoạch phục hồi"
        },
        {
          cid: "Q018",
          role: "Phỏng vấn tuyến đầu trong BIA",
          diffWords: ["business impact assessment (BIA)", "personnel at the ground level"],
          ansWords: ["more institutional knowledge"],
          note: "Tuyến đầu có nhiều institutional knowledge (tránh bẫy A \"candid and forthright\")"
        },
        {
          cid: "Q256",
          role: "Ethical Impact Assessment (4 đề)",
          diffWords: ["ethical impact assessment"],
          ansWords: ["preventing future problems"],
          note: "EIA = phòng ngừa vấn đề tương lai (KHÔNG phải causes of future errors)"
        },
        {
          cid: "Q084",
          role: "Quality control → Lessons learned",
          diffWords: ["quality control issues"],
          ansWords: ["Lessons learned report"],
          note: "Kiểm soát chất lượng → Lessons learned report (BIA nằm làm nhiễu A!)"
        }
      ]
    },
    {
      id: "G23",
      tier: 1,
      badge: "Bẫy chéo cụm từ · Ra 6 đề",
      title: "Change Management: Định nghĩa chung vs Vai trò trong Văn hóa đạo đức",
      tip: "Cặp bẫy chéo cực tinh vi! Q117 hỏi mục đích change management trong \"creating an ethical organizational culture\" → smooth transition. Nên khi gặp Q115 (ra 6 đề!) hỏi định nghĩa change management, đáp án B cố tình gài đúng cụm \"fostering an ethical organizational culture\" — PHẢI CHỌN C \"making organizational change\"!",
      items: [
        {
          cid: "Q115",
          role: "Định nghĩa (6 đề · Bẫy B↔C!)",
          diffWords: ["describes change management"],
          ansWords: ["making organizational change"],
          note: "Định nghĩa chuẩn là \"making organizational change\" (LOẠI bẫy B \"fostering an ethical organizational culture\")"
        },
        {
          cid: "Q117",
          role: "Mục đích với văn hóa đạo đức (4 đề)",
          diffWords: ["purpose of change management", "creating an ethical organizational culture"],
          ansWords: ["smooth transition"],
          note: "Mục đích = tạo chuyển đổi mượt mà (smooth transition — không phải fast/slow)"
        }
      ]
    },
    {
      id: "G24",
      tier: 1,
      badge: "Bẫy chéo 2 chiều",
      title: "Machine Learning: Regression (có nhãn số) vs K-means Clustering (không nhãn)",
      tip: "Đáp án câu này là phương án nhiễu của câu kia! Dự đoán giá trị số liên tục có nhãn (sales revenue) = Regression (Clustering là nhiễu D). Tìm mẫu trong dữ liệu lớn KHÔNG có nhãn định sẵn (without pre-assigned labels) = K-means clustering (Linear Regression là nhiễu B).",
      items: [
        {
          cid: "Q005",
          role: "Dự đoán doanh thu (có nhãn số)",
          diffWords: ["predict is how much sales revenue"],
          ansWords: ["Regression"],
          note: "Dự đoán con số liên tục → Regression (Clustering nằm làm nhiễu)"
        },
        {
          cid: "Q085",
          role: "Tìm pattern không nhãn",
          diffWords: ["without pre-assigned labels"],
          ansWords: ["K-means clustering"],
          note: "Không có nhãn → K-means clustering (Linear Regression nằm làm nhiễu)"
        }
      ]
    },
    {
      id: "G25",
      tier: 1,
      badge: "6 câu xoay vòng 1 bộ đáp án",
      title: "Bộ nguyên lý đạo đức: Privacy · Accountability · Explainability · Transparency · Fairness",
      tip: "6 câu xoay vòng đúng 1 bộ từ khóa! Chốt nhanh từng khóa: Khẩn cấp truy vết dịch bệnh (Chọn 2, Q110) → Privacy + Accountability; Trách nhiệm bên liên quan (Q204) → Accountability; Giải thích cho người không chuyên (Q326) → Explainability (tránh Interpretability); Xung đột với Sở hữu trí tuệ IP (Q338) → Transparency/explainability; Phổ biến nhất trong khung đạo đức AI (Q250) → Fairness and non-discrimination (Transparency nằm làm bẫy A!); KHÔNG phổ biến (Q222) → Humanity.",
      items: [
        {
          cid: "Q110",
          role: "Khẩn cấp contact-tracing (Chọn 2)",
          diffWords: ["emergency situation", "contact-tracing", "Select two"],
          ansWords: ["Privacy", "Accountability"],
          note: "Khẩn cấp dịch bệnh → Privacy + Accountability (Explainability là nhiễu C)"
        },
        {
          cid: "Q204",
          role: "Stakeholder responsibility (4 đề)",
          diffWords: ["stakeholder responsibility"],
          ansWords: ["Accountability"],
          note: "Trách nhiệm các bên liên quan → Accountability"
        },
        {
          cid: "Q326",
          role: "Mô tả cho người không chuyên",
          diffWords: ["subset of transparency", "non-expert"],
          ansWords: ["Explainability"],
          note: "Giải thích cho non-expert → Explainability (đừng nhầm Interpretability!)"
        },
        {
          cid: "Q338",
          role: "Xung đột với IP (Sở hữu trí tuệ)",
          diffWords: ["intellectual property often at odds with"],
          ansWords: ["Transparency/explainability"],
          note: "IP giữ bí mật → mâu thuẫn với Transparency/explainability"
        },
        {
          cid: "Q250",
          role: "Phổ biến nhất trong khung AI",
          diffWords: ["most commonly cited in AI-based ethical frameworks"],
          ansWords: ["Fairness and non-discrimination"],
          note: "Chọn Fairness and non-discrimination (bẫy A là Transparency and explainability!)"
        },
        {
          cid: "Q222",
          role: "Bẫy NOT (Không phổ biến)",
          diffWords: ["NOT a common consideration"],
          ansWords: ["Humanity"],
          note: "Privacy, Security, Transparency đều phổ biến → loại trừ còn Humanity"
        }
      ]
    },

    // ==================== TIER 2: CÙNG KHUNG ĐỀ & CHUNG BỘ LỰA CHỌN (12 NHÓM) ====================
    {
      id: "G26",
      tier: 2,
      badge: "Cụm 9 câu cùng khung",
      title: "Internal & External Ethics Policies (Toàn bộ vòng đời + Tracking)",
      tip: "9 câu cùng khung \"internal and external ethics policies\"! Chú ý 3 cặp siêu dễ lộn: (1) Q060 info gathering → \"unearth best practices from peers\" ↔ Q380 external stakeholders → \"unearth new insights... target demographic\"; (2) Q264 operationalize via procedures → Concrete examples ↔ Q274 adhered to in practice → unambiguous procedures; (3) Q251 tracking number & severity → chọn Transparency (LOẠI bẫy C \"qualitative\" vì số lượng & mức độ là định lượng!).",
      items: [
        {
          cid: "Q059",
          role: "Policy owner",
          diffWords: ["policy owner"],
          ansWords: ["bring the right internal and external stakeholders together"],
          note: "Policy owner → kết nối đúng stakeholders để soạn thảo"
        },
        {
          cid: "Q060",
          role: "Info gathering (trước soạn)",
          diffWords: ["comprehensive information gathering phase before drafting"],
          ansWords: ["unearth best practices from peers"],
          note: "Info gathering → unearth BEST PRACTICES from peers"
        },
        {
          cid: "Q380",
          role: "Engage external stakeholders",
          diffWords: ["engage external stakeholders during the development"],
          ansWords: ["unearth new insights", "target demographic community"],
          note: "External stakeholders → unearth NEW INSIGHTS ở cộng đồng mục tiêu"
        },
        {
          cid: "Q310",
          role: "Finalization (trước duyệt)",
          diffWords: ["finalization", "before approval"],
          ansWords: ["Documenting the assumptions and choices"],
          note: "Chốt trước khi duyệt → ghi lại các giả định & lựa chọn"
        },
        {
          cid: "Q264",
          role: "Operationalize via procedures",
          diffWords: ["operationalize", "via procedures"],
          ansWords: ["Concrete examples"],
          note: "Đề đã nhắc \"via procedures\" → tài sản cần thêm là Concrete examples"
        },
        {
          cid: "Q274",
          role: "Adhered to in practice",
          diffWords: ["adhered to in practice"],
          ansWords: ["unambiguous procedures tied to the clauses"],
          note: "Đảm bảo tuân thủ thực tế → quy trình rõ ràng gắn điều khoản"
        },
        {
          cid: "Q113",
          role: "Continually refreshing",
          diffWords: ["continually refreshing"],
          ansWords: ["emergent risks and changing ethical posture"],
          note: "Cập nhật liên tục → bắt kịp rủi ro mới phát sinh"
        },
        {
          cid: "Q179",
          role: "Communications",
          diffWords: ["communications"],
          ansWords: ["Simple to follow examples"],
          note: "Truyền thông chính sách → ví dụ đơn giản dễ làm theo"
        },
        {
          cid: "Q251",
          role: "Tracking violations (Bẫy qualitative)",
          diffWords: ["tracking the number and severity", "ethical violations"],
          ansWords: ["transparency around the efforts to improve the policies"],
          note: "Chọn transparency (LOẠI bẫy C \"qualitative\" vì số lượng/mức độ là định lượng!)"
        }
      ]
    },
    {
      id: "G27",
      tier: 2,
      badge: "Cụm 11 câu · Chung bộ đáp án",
      title: "Triết lý đạo đức: Utilitarianism, Deontology, Categorical Imperative & Beneficence",
      tip: "Chốt từ khóa 1 giây: Greatest good / maximizing happiness → Utilitarianism (Q224, Q041, Q396, Q102). Global moral code / duties & rules / ends in themselves → Deontology / Kantian (Q307, Q050, Q183); riêng Categorical imperative (Q180, Chọn 3) nhớ LOẠI đáp án A vì nhắc \"potential outcomes\"! Beneficence = làm điều tốt (do only good, mở rộng cả động vật & môi trường). Non-maleficence = không gây hại (do no harm).",
      items: [
        {
          cid: "Q224",
          role: "School · Greatest good",
          diffWords: ["greatest good for the greatest amount of people"],
          ansWords: ["Utilitarianism"],
          note: "Greatest good → Utilitarianism (Thuyết vị lợi)"
        },
        {
          cid: "Q041",
          role: "Framework · Greatest good",
          diffWords: ["greatest good for the greatest number of people"],
          ansWords: ["Utilitarianism"],
          note: "Greatest good → Utilitarianism"
        },
        {
          cid: "Q396",
          role: "Normative · Maximizing happiness",
          diffWords: ["maximizing happiness"],
          ansWords: ["Utilitarianism"],
          note: "Tối đa hóa hạnh phúc → Utilitarianism (chung 3/4 đáp án với Q307/Q183!)"
        },
        {
          cid: "Q102",
          role: "Hỏi ngược · Utilitarianism",
          diffWords: ["defining feature of utilitarianism"],
          ansWords: ["Maximizing overall happiness"],
          note: "Hỏi ngược từ tên thuyết → Maximizing overall happiness"
        },
        {
          cid: "Q307",
          role: "School · Global moral code",
          diffWords: ["global moral code"],
          ansWords: ["Deontology"],
          note: "Global moral code → Deontology (Đạo đức bổn phận)"
        },
        {
          cid: "Q050",
          role: "Framework · Duties & rules",
          diffWords: ["moral duties and rules"],
          ansWords: ["Deontological Ethics"],
          note: "Duties & rules → Deontological Ethics"
        },
        {
          cid: "Q183",
          role: "Ends in themselves",
          diffWords: ["ends in themselves, not merely as means"],
          ansWords: ["Kantian deontology"],
          note: "Con người là mục đích, không chỉ là công cụ → Kantian deontology"
        },
        {
          cid: "Q180",
          role: "Categorical imperative (Chọn 3)",
          diffWords: ["categorical imperative", "Select three"],
          ansWords: ["universal law", "treat them always as an end", "use reason to will moral laws"],
          note: "LOẠI bẫy A (có chữ \"moral duty\" nhưng lại dựa vào \"potential outcomes\"!)"
        },
        {
          cid: "Q215",
          role: "Beneficence",
          diffWords: ["beneficence"],
          ansWords: ["promotion of well-being", "animals, the environment, and societies"],
          note: "Chọn câu rộng hơn: gồm cả động vật, môi trường, xã hội (tránh bẫy C chỉ có người!)"
        },
        {
          cid: "Q182",
          role: "Non-maleficence",
          diffWords: ["non-maleficence"],
          ansWords: ["doing no harm"],
          note: "Non-maleficence = không gây hại (doing no harm)"
        },
        {
          cid: "Q090",
          role: "So sánh cả 2",
          diffWords: ["difference between beneficence and non-maleficence"],
          ansWords: ["do only good", "do no harm"],
          note: "Beneficence = do only good · Non-maleficence = do no harm"
        }
      ]
    },
    {
      id: "G28",
      tier: 2,
      badge: "Ra 6 đề · Chung đáp án",
      title: "Fairness: Equality of False Negatives vs Statistical Parity",
      tip: "Cân bằng SỐ LỖI SAI (equalizes the number of mistakes) giữa các nhóm con để giảm hại → Equality of false negatives (Q101 ra tới 6 đề!). Còn cân bằng đầu ra (outputs), chia đều vé (tickets evenly), hoặc bỏ qua công trạng (fails to address merit) → đều là Statistical parity.",
      items: [
        {
          cid: "Q101",
          role: "Equalizes mistakes (6 đề!)",
          diffWords: ["equalizes the number of mistakes"],
          ansWords: ["equality of false negatives"],
          note: "Equalizes mistakes → equality of false negatives"
        },
        {
          cid: "Q253",
          role: "Equality on outputs",
          diffWords: ["equality on the outputs"],
          ansWords: ["statistical parity"],
          note: "Công bằng tỷ lệ đầu ra → statistical parity"
        },
        {
          cid: "Q308",
          role: "Fails to address merit",
          diffWords: ["fails to address merit"],
          ansWords: ["statistical parity"],
          note: "Bỏ qua năng lực/công trạng → statistical parity"
        },
        {
          cid: "Q343",
          role: "Dividing tickets evenly",
          diffWords: ["dividing tickets evenly"],
          ansWords: ["statistical parity"],
          note: "Chia đều vé giữa các nhóm → statistical parity"
        }
      ]
    },
    {
      id: "G29",
      tier: 2,
      badge: "Chung bộ đáp án · Bẫy chéo",
      title: "Phân biệt các loại Bias & Bẫy chéo Attribution Error ↔ Illusory-Correlation",
      tip: "Lặp lại cùng dữ liệu (over and over) → Reinforcement. Tin máy hơn người / scraped Twitter / quá phụ thuộc công nghệ (over-reliance) → Automation. Chỉ tìm trong dữ liệu sẵn có (existing) → Availability. Không phản ánh full environment → Sample; không đại diện population → Selection. Đặc biệt Q229 ↔ Q399 bẫy chéo 100%: \"assume cause and effect from correlated variables\" là đáp án của Illusory-correlation (Q399), nằm làm nhiễu A của Fundamental attribution error (Q229 → tự biện hộ hoàn cảnh, đổ lỗi tính cách người khác)!",
      items: [
        {
          cid: "Q011",
          role: "Reinforcement bias",
          diffWords: ["same data is sampled over and over again"],
          ansWords: ["Reinforcement bias"],
          note: "Lặp lại cùng 1 tập dữ liệu → Reinforcement"
        },
        {
          cid: "Q037",
          role: "Automation bias (Định nghĩa)",
          diffWords: ["trust an automated decision-making system (ADS) over a human's decision"],
          ansWords: ["Automation bias"],
          note: "Tin hệ thống tự động hơn người → Automation"
        },
        {
          cid: "Q176",
          role: "Automation bias (Ví dụ lạ!)",
          diffWords: ["example of automation bias"],
          ansWords: ["scraped Twitter data over survey data"],
          note: "Cực dễ sai: ưu tiên scraped Twitter data hơn survey data"
        },
        {
          cid: "Q199",
          role: "Automation bias (Tâm lý)",
          diffWords: ["psychological reason contributes to automation bias"],
          ansWords: ["Over-reliance on technology"],
          note: "Nguyên nhân tâm lý → quá phụ thuộc công nghệ (tránh bẫy D distrust in human judgment)"
        },
        {
          cid: "Q289",
          role: "Availability bias",
          diffWords: ["only seek attributes in existing collected data"],
          ansWords: ["availability bias"],
          note: "Chỉ lấy thuộc tính sẵn có → Availability"
        },
        {
          cid: "Q304",
          role: "Sample bias",
          diffWords: ["collected data doesn't accurately reflect the full environment"],
          ansWords: ["sample bias"],
          note: "Không phản ánh full environment → Sample bias"
        },
        {
          cid: "Q168",
          role: "Selection bias",
          diffWords: ["training data is not representative of the population"],
          ansWords: ["Selection bias"],
          note: "Không đại diện population → Selection bias (có Availability làm bẫy)"
        },
        {
          cid: "Q229",
          role: "Fundamental attribution error",
          diffWords: ["fundamental attribution error"],
          ansWords: ["caused by the situation", "caused by a personality trait"],
          note: "Mình sai do hoàn cảnh, người khác sai do tính cách (nhiễu A chính là định nghĩa Q399!)"
        },
        {
          cid: "Q399",
          role: "Illusory-correlation bias",
          diffWords: ["illusory-correlation bias"],
          ansWords: ["incorrectly assume a cause and effect relationship", "correlated"],
          note: "Nhầm tương quan thành nhân-quả → illusory-correlation bias"
        }
      ]
    },
    {
      id: "G30",
      tier: 2,
      badge: "Đảo chủ ngữ A ↔ B",
      title: "Bẫy đảo chủ ngữ 2 phương án: Open Door vs Employee Voice · Workshop vs Ethics Training",
      tip: "Cả Q363 và Q279 đều là dạng 2 lựa chọn A/B đảo ngược chủ ngữ y hệt nhau! Nhớ mẹo 3 giây: (1) Employee voice mới là bên \"follows up\" (Open door không đảm bảo nhân viên thấy được lắng nghe); (2) Ethics training dạy lý thuyết (company values), còn Culture-building workshop hướng dẫn thực hành vào công việc hằng ngày (daily practice).",
      items: [
        {
          cid: "Q112",
          role: "Open door = Employee voice?",
          diffWords: ["Is an open door policy equivalent"],
          ansWords: ["No", "does not ensure employees feel heard"],
          note: "Không — open door không đảm bảo nhân viên thấy được lắng nghe"
        },
        {
          cid: "Q363",
          role: "Đảo vế A↔B · Employee voice",
          diffWords: ["How is employee voice different"],
          ansWords: ["Employee voice follows up"],
          note: "Employee voice mới có bước follow up (tránh bẫy A đảo ngược!)"
        },
        {
          cid: "Q279",
          role: "Đảo vế A↔B · Workshop vs Training",
          diffWords: ["culture-building workshop different from ethics training"],
          ansWords: ["integrate company values into daily practice", "ethics training teaches the company values"],
          note: "Workshop = thực hành hằng ngày (daily practice); Training = dạy giá trị công ty"
        },
        {
          cid: "Q347",
          role: "Ethics training hiệu quả",
          diffWords: ["makes ethics training effective"],
          ansWords: ["All of the others"],
          note: "Ngắn gọn tập trung + tương tác + đơn giản trực tiếp → All of the others"
        }
      ]
    },
    {
      id: "G31",
      tier: 2,
      badge: "Cùng chủ đề · Khác góc hỏi",
      title: "Stakeholders trong Risk Management & Bộ 3 câu Fair Competition",
      tip: "Stakeholders ngay từ đầu (at the beginning) → accountability & transparency; Stakeholders từ đa phòng ban (diverse areas) → more perspectives. Fair competition có 3 góc hỏi: Why important (Q162) → builds user trust; Ethical benefit (Q390) → lowering costs; How foster innovation & trust (Q167) → encouraging diverse ideas and approaches.",
      items: [
        {
          cid: "Q190",
          role: "Stakeholders · Từ đầu",
          diffWords: ["at the beginning of the ethical risk management process"],
          ansWords: ["accountability and transparency"],
          note: "Ngay từ đầu → cam kết accountability & transparency"
        },
        {
          cid: "Q232",
          role: "Stakeholders · Đa phòng ban",
          diffWords: ["from diverse areas of business when identifying risk"],
          ansWords: ["more perspectives", "better risk identification"],
          note: "Đa mảng kinh doanh → nhiều góc nhìn hơn"
        },
        {
          cid: "Q162",
          role: "Fair competition · Why important",
          diffWords: ["Why is fair competition an important ethical consideration"],
          ansWords: ["builds user trust in technology as a whole"],
          note: "Why important → xây dựng niềm tin người dùng (user trust)"
        },
        {
          cid: "Q390",
          role: "Fair competition · Ethical benefit",
          diffWords: ["ethical benefit of incorporating fair competition"],
          ansWords: ["Lowering product and service costs"],
          note: "Ethical benefit → giảm giá sản phẩm/dịch vụ cho người dùng"
        },
        {
          cid: "Q167",
          role: "Fair competition · Foster innovation",
          diffWords: ["How can fair competition", "foster innovation and trust"],
          ansWords: ["encouraging diverse ideas and approaches"],
          note: "How foster innovation & trust → khuyến khích ý tưởng & cách tiếp cận đa dạng"
        }
      ]
    },
    {
      id: "G32",
      tier: 2,
      badge: "Khung chuẩn AI & Bẫy phản trực giác",
      title: "AI Standards (ISO 42001 / Montreal / Beijing) & Bẫy xóa dữ liệu lỗi",
      tip: "Tiêu chuẩn quốc tế AI governance → ISO/IEC 42001 (tránh ISO 27001); inclusive & responsible → Montreal Declaration; nhấn mạnh R&D → Beijing AI Principles (có Montreal làm bẫy D!). Riêng Q368 cực phản trực giác: \"Delete any erroneous data\" (tự ý xóa dữ liệu lỗi) cũng là hành vi có vấn đề đạo đức!",
      items: [
        {
          cid: "Q043",
          role: "AI governance standard",
          diffWords: ["international standard", "AI governance"],
          ansWords: ["ISO/IEC 42001"],
          note: "Chuẩn quốc tế quản trị AI → ISO/IEC 42001 (tránh ISO 27001)"
        },
        {
          cid: "Q105",
          role: "Inclusive & responsible",
          diffWords: ["inclusive and responsible development"],
          ansWords: ["Montreal Declaration"],
          note: "Inclusive & responsible → Montreal Declaration"
        },
        {
          cid: "Q154",
          role: "Nhấn mạnh R&D",
          diffWords: ["research and development (R&D)"],
          ansWords: ["The Beijing AI Principles"],
          note: "Nhấn mạnh R&D → Beijing AI Principles (Montreal nằm làm bẫy D!)"
        },
        {
          cid: "Q368",
          role: "Bẫy phản trực giác (Chọn 2)",
          diffWords: ["ethically problematic", "Select two"],
          ansWords: ["Manipulate data", "Delete any erroneous data"],
          note: "Tự ý xóa dữ liệu lỗi (Delete erroneous data) cũng là hành vi có vấn đề đạo đức!"
        }
      ]
    },
    {
      id: "G33",
      tier: 2,
      badge: "Cụm 7 câu cùng khung",
      title: "Tạo & Thúc đẩy Văn hóa Đạo đức (Ethical Organizational Culture)",
      tip: "7 câu cùng khung \"create/build/promote/foster an ethical organizational culture\" — chỉ cần bắt đúng từ khóa góc hỏi! Chung chung (Q242) → Transparency about company values; Phòng HR (Q247) → culture fit; Nguồn lực phổ biến nhất (Q328) → Human resources; Corporate governance (Q208, 6 đề!) → systemic approach with incentive systems; Strategy tổng quát (Q119) → ethics training; Dùng Data Science (Q054) → ethical guidelines into data analytics; Top-down (Q160) → leadership actively models ethical behavior.",
      items: [
        {
          cid: "Q242",
          role: "Cách tạo (Chung)",
          diffWords: ["How do you create an ethical organizational culture"],
          ansWords: ["Transparency about company values"],
          note: "Minh bạch về giá trị công ty (không phải chỉ top-down/bottom-up hay văn bản)"
        },
        {
          cid: "Q247",
          role: "Phòng HR giúp thế nào?",
          diffWords: ["human resources department help build"],
          ansWords: ["culture fit"],
          note: "HR tuyển dụng dựa trên sự phù hợp văn hóa (culture fit)"
        },
        {
          cid: "Q328",
          role: "Nguồn lực phổ biến nhất",
          diffWords: ["organizational resource is most commonly used"],
          ansWords: ["Human resources"],
          note: "Nguồn lực hay dùng nhất để nuôi dưỡng văn hóa → Human resources"
        },
        {
          cid: "Q208",
          role: "Corporate governance (6 đề!)",
          diffWords: ["approach to corporate governance", "create an ethical organizational culture"],
          ansWords: ["systemic approach with incentive systems"],
          note: "Cách tiếp cận hệ thống kèm cơ chế khuyến khích (loại oversight committee / compliance board)"
        },
        {
          cid: "Q119",
          role: "Chiến lược cốt lõi",
          diffWords: ["strategy is key to building and maintaining"],
          ansWords: ["ethics training and effective sessions"],
          note: "Chiến lược xây dựng & duy trì → đào tạo đạo đức hiệu quả"
        },
        {
          cid: "Q054",
          role: "Bằng Data Science",
          diffWords: ["using Data Science"],
          ansWords: ["ethical guidelines into data analytics processes"],
          note: "Nhắc Data Science → tích hợp hướng dẫn đạo đức vào quy trình phân tích dữ liệu"
        },
        {
          cid: "Q160",
          role: "Từ trên xuống (Top-down)",
          diffWords: ["from the top down"],
          ansWords: ["Leadership actively models ethical behavior"],
          note: "Top-down → lãnh đạo chủ động làm gương hành vi đạo đức"
        }
      ]
    },
    {
      id: "G34",
      tier: 2,
      badge: "Cùng khung · Bẫy đảo vế",
      title: "Hội đồng Đạo đức (Ethics Board) & Tẩy trắng đạo đức (Ethics Washing)",
      tip: "Phân biệt 4 câu về Ethics Board: Duties (Q051) → All of the others; Significance (Q118) → oversee guidelines & ensure accountability; Purpose (Q309, 4 đề) → values-based intentions + transparency into data-driven technologies (tránh bẫy B \"decrease dangers\"); Khi nào thành ethics washing (Q361, 4 đề) → no power to institute change. Ở Q231 cẩn thận bẫy đảo vế B↔D: Genuine ethical action bị thay thế bởi superficial promises!",
      items: [
        {
          cid: "Q051",
          role: "Duties (4 đề)",
          diffWords: ["duties of an ethics board"],
          ansWords: ["All of the others"],
          note: "Bao gồm cả 3 nhiệm vụ → All of the others"
        },
        {
          cid: "Q118",
          role: "Significance",
          diffWords: ["significance of an ethics board"],
          ansWords: ["oversee ethical guidelines", "ensure accountability"],
          note: "Giám sát hướng dẫn đạo đức & đảm bảo trách nhiệm giải trình"
        },
        {
          cid: "Q309",
          role: "Purpose (4 đề)",
          diffWords: ["purpose of having an Ethics Board"],
          ansWords: ["values-based intentions", "increase transparency", "data-driven technologies"],
          note: "Giữ định hướng theo giá trị + tăng minh bạch công nghệ dữ liệu"
        },
        {
          cid: "Q361",
          role: "Khi nào là Ethics washing? (4 đề)",
          diffWords: ["board of ethics be an example of ethics washing"],
          ansWords: ["no power to institute change"],
          note: "Hội đồng đạo đức không có thực quyền thay đổi = ethics washing"
        },
        {
          cid: "Q231",
          role: "Định nghĩa Ethics washing (Đảo vế!)",
          diffWords: ["describes ethics washing"],
          ansWords: ["Genuine ethical action gets replaced by superficial promises"],
          note: "Hành động thật bị thay bằng lời hứa hão (tránh bẫy B đảo ngược!)"
        }
      ]
    },
    {
      id: "G35",
      tier: 2,
      badge: "Chung bộ đáp án Training/Val/Test",
      title: "Cross-Validation: Validation Set vs Optimized Training Set (60/20/20)",
      tip: "Cả 2 câu xoay quanh chia tập train/validate/test! Hỏi tập con nào dùng để tinh chỉnh hiệu năng mô hình (tune performance) → Validation set (Q122). Hỏi tên gọi của cách chia 60% train / 20% validate / 20% multiple tests → optimized training set (Q369, tránh bẫy \"classic training set\"!).",
      items: [
        {
          cid: "Q122",
          role: "Tập dùng để tune (4 đề)",
          diffWords: ["cross-validation", "tune the performance"],
          ansWords: ["Validation set"],
          note: "Tinh chỉnh siêu tham số / hiệu năng → Validation set"
        },
        {
          cid: "Q369",
          role: "Chia 60% / 20% / 20% (3 đề)",
          diffWords: ["feeding 60% of data, validating on 20%", "remaining 20%"],
          ansWords: ["optimized training set"],
          note: "Chia 60/20/20 kèm nhiều bài test → optimized training set"
        }
      ]
    },
    {
      id: "G36",
      tier: 2,
      badge: "Chung nhiễu privacy & competition",
      title: "Explainable AI: Game Theory vs Trust",
      tip: "Hai câu cùng nhắc Explainable AI và dùng chung 2 nhiễu \"privacy\" & \"competition\"! Cải thiện kết quả NHÓM qua hệ thống gợi ý giải thích được (Q064) → game theory. Hợp tác giữa AI và con người trong phong trào Explainable AI phụ thuộc vào gì (Q275) → trust.",
      items: [
        {
          cid: "Q064",
          role: "Cải thiện kết quả nhóm",
          diffWords: ["Group outcomes being improved", "explainable recommendation systems"],
          ansWords: ["game theory"],
          note: "Tối ưu kết quả nhóm trong gợi ý giải thích được → game theory"
        },
        {
          cid: "Q275",
          role: "Hợp tác AI & con người (3 đề)",
          diffWords: ["explainable AI movement", "cooperation between agents"],
          ansWords: ["trust"],
          note: "Hợp tác giữa thuật toán và con người dựa trên → trust"
        }
      ]
    },
    {
      id: "G37",
      tier: 2,
      badge: "Bẫy chéo Noise & Cặp tung đồng xu",
      title: "Differential Privacy: Noise vs Outliers & Quy tắc tung đồng xu (50%)",
      tip: "Chú ý bẫy chéo \"noise\"! Differential privacy hoạt động bằng cách thêm NOISE vào dataset (Q131), nhưng dữ liệu nằm ngoài phân phối chuẩn là OUTLIERS (Q276, Noise nằm làm nhiễu D!). Với cặp tung đồng xu: quy tắc giữ riêng tư (Q336) là ngửa trả lời thật, sấp trả lời ngẫu nhiên (heads true, tails random); tỷ lệ câu trả lời thật (truthful responses) trong mô hình tung 2 lần (Q313) là 50% (cẩn thận bẫy A 75%!).",
      items: [
        {
          cid: "Q131",
          role: "Differential privacy thêm gì?",
          diffWords: ["Differential privacy works by adding"],
          ansWords: ["noise"],
          note: "Differential privacy thêm noise (k-anonymity là nhiễu D)"
        },
        {
          cid: "Q276",
          role: "Ngoài phân phối chuẩn → Outliers",
          diffWords: ["data outside the normal distribution"],
          ansWords: ["Outliers"],
          note: "Dữ liệu ngoài phân phối chuẩn → Outliers (Noise là nhiễu D!)"
        },
        {
          cid: "Q336",
          role: "Quy tắc tung đồng xu",
          diffWords: ["coin is flipped", "yes/no"],
          ansWords: ["heads for true answer, tails for random answer"],
          note: "Ngửa = trả lời thật, Sấp = trả lời ngẫu nhiên"
        },
        {
          cid: "Q313",
          role: "Tỷ lệ trả lời thật (50% vs 75%)",
          diffWords: ["double coin flip", "amount of truthful"],
          ansWords: ["50%"],
          note: "Số câu trả lời thật (truthful) là 50% (tránh bấm nhầm 75%!)"
        }
      ]
    }
  ]
};
