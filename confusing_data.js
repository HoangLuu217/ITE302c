window.ITE302C_CONFUSING = {
  version: 1,
  tiers: {
    1: {
      label: "Mức 1 · Khác vài chữ — đổi đáp án",
      shortLabel: "Khác vài chữ",
      desc: "Các cặp/bộ câu hỏi chỉ đổi 1–2 từ khóa hoặc đảo vế nhưng đáp án thay đổi hoàn toàn."
    },
    2: {
      label: "Mức 2 · Cùng khung đề & Bẫy ngược",
      shortLabel: "Cùng khung & Bẫy ngược",
      desc: "Các cụm câu hỏi dùng chung khung đề, chung bộ 4 đáp án, hoặc câu phủ định dễ đọc lướt."
    }
  },
  groups: [
    // ==================== TIER 1: KHÁC VÀI CHỮ — ĐỔI ĐÁP ÁN (16 NHÓM) ====================
    {
      id: "G01",
      tier: 1,
      badge: "Khác đúng 1 chữ",
      title: "Basic vs Learning vs Complex Learning Algorithm",
      tip: "Khác đúng 1 chữ \"complex\"! Không có \"complex\" → so thuật toán thường (input → output) với thuật toán học (dùng output cho input tiếp theo). Có \"complex\" → basic có số lựa chọn tối ưu cố định, còn complex được tự do tìm model riêng.",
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
        }
      ]
    },
    {
      id: "G02",
      tier: 1,
      badge: "Đổi 1 chữ · Bẫy chéo",
      title: "External vs Internal Stakeholders (Code of Ethics)",
      tip: "Đáp án câu này nằm ngay trong phương án nhiễu của câu kia! External (bên ngoài) = Regulators (cơ quan quản lý). Internal (nội bộ) = Designers (cùng Developers, Business managers).",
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
          note: "Internal → Designers (Regulators nằm làm nhiễu)"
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
      badge: "Bộ 3 · Đều Chọn 2",
      title: "Truyền thông rủi ro: Organization vs Individual vs Pitfalls",
      tip: "Cả 3 câu đều Chọn 2 đáp án! Nhìn đối tượng & chiều hỏi: Strategies + Organization → đa định dạng + real time; Strategies + Individual → chủ động (proactive) + cho góp ý (input); Pitfalls + Organization → thông điệp rời rạc (disjointed) + không chú ý flow.",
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
          role: "Cạm bẫy · Pitfalls",
          diffWords: ["pitfalls", "to the organization"],
          ansWords: ["disjointed message", "flow of messaging"],
          note: "Pitfalls (lỗi cần tránh) → rời rạc + bỏ qua flow"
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
      badge: "Bẫy chéo Red Team",
      title: "Penetration Testing: Red Team vs White Team",
      tip: "Red team = phe tấn công giả lập (simulated attacks). Phe giám sát/điều phối đảm bảo tuân thủ luật chơi ROE (oversees & adherence to ROE) = White team — đừng bấm nhầm Red/Blue team!",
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
        }
      ]
    },
    {
      id: "G15",
      tier: 1,
      badge: "Chọn 1 vs Chọn 2",
      title: "Đánh giá Linear Regression: Cost Function vs MSE & RMSE",
      tip: "Câu chọn 1 hỏi nhóm chỉ số tổng quát cho hồi quy tuyến tính → Cost function (loại Accuracy/ROC dùng cho phân loại). Câu chọn 2 hỏi cụ thể 2 hàm chi phí → MSE và RMSE.",
      items: [
        {
          cid: "Q337",
          role: "Chọn 1 · Nhóm chỉ số",
          diffWords: ["metrics", "linear regression"],
          ansWords: ["Cost function"],
          note: "Linear regression dùng Cost function"
        },
        {
          cid: "Q292",
          role: "Chọn 2 · Tên cụ thể",
          diffWords: ["cost functions", "linear regression", "Select two"],
          ansWords: ["Mean squared error (MSE)", "Root mean squared error (RMSE)"],
          note: "2 cost functions cụ thể: MSE & RMSE"
        }
      ]
    },
    {
      id: "G16",
      tier: 1,
      badge: "Thuận / Nghịch / Hỏi ngược",
      title: "Code of Ethics: Ít áp dụng vs Triển khai vs Lý do SAI khi pilot",
      tip: "Bộ 3 rất hay nhầm chiều hỏi! Q052 hỏi nguyên nhân ít áp dụng (thiếu rõ ràng + thiếu nhận thức); Q058 hỏi lý do triển khai (thúc đẩy hành vi đạo đức + nhất quán); Q161 HỎI NGƯỢC \"problematic reason\" → chọn lý do phô diễn hình thức (demonstrates the seriousness).",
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
          cid: "Q161",
          role: "Bẫy hỏi ngược (Problematic)",
          diffWords: ["problematic reason to pilot"],
          ansWords: ["demonstrates the seriousness"],
          note: "Hỏi lý do CÓ VẤN ĐỀ → chỉ để \"chứng minh sự nghiêm túc\""
        }
      ]
    },

    // ==================== TIER 2: CÙNG KHUNG ĐỀ / CÙNG BỘ ĐÁP ÁN / BẪY NGƯỢC (7 NHÓM) ====================
    {
      id: "G17",
      tier: 2,
      badge: "Cụm 8 câu cùng khung",
      title: "Internal & External Ethics Policies (Toàn bộ vòng đời)",
      tip: "8 câu cùng khung \"internal and external ethics policies\"! Đặc biệt để ý 2 cặp siêu dễ lộn: (1) Q060 info gathering → \"unearth best practices from peers\" ↔ Q380 external stakeholders → \"unearth new insights... target demographic\"; (2) Q264 operationalize via procedures → Concrete examples ↔ Q274 adhered to in practice → unambiguous procedures.",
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
        }
      ]
    },
    {
      id: "G18",
      tier: 2,
      badge: "Chung bộ đáp án",
      title: "Triết lý đạo đức: Utilitarianism, Deontology, Beneficence & Non-maleficence",
      tip: "Chốt từ khóa 1 giây: Greatest good / maximizing happiness → Utilitarianism. Global moral code / duties & rules / ends in themselves → Deontology (Kantian). Beneficence = làm điều tốt (do only good, mở rộng cả động vật & môi trường). Non-maleficence = không gây hại (do no harm).",
      items: [
        {
          cid: "Q224",
          role: "School · Greatest good",
          diffWords: ["greatest good for the greatest amount of people"],
          ansWords: ["Utilitarianism"],
          note: "Greatest good → Utilitarianism (Thuyết vị lợi)"
        },
        {
          cid: "Q307",
          role: "School · Global moral code",
          diffWords: ["global moral code"],
          ansWords: ["Deontology"],
          note: "Global moral code → Deontology (Đạo đức bổn phận)"
        },
        {
          cid: "Q041",
          role: "Framework · Greatest good",
          diffWords: ["greatest good for the greatest number of people"],
          ansWords: ["Utilitarianism"],
          note: "Greatest good → Utilitarianism"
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
      id: "G19",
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
      id: "G20",
      tier: 2,
      badge: "Chung bộ đáp án",
      title: "Phân biệt 5 loại Bias cực dễ nhầm",
      tip: "Lấy mẫu lặp đi lặp lại (over and over) → Reinforcement. Tin máy hơn người / dùng dữ liệu cào tự động Twitter thay vì survey → Automation. Chỉ tìm trong dữ liệu sẵn có (existing) → Availability. Không phản ánh full environment → Sample; không đại diện population → Selection.",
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
        }
      ]
    },
    {
      id: "G21",
      tier: 2,
      badge: "Đảo chủ ngữ trong đáp án",
      title: "Open Door Policy vs Employee Voice",
      tip: "Open door policy KHÔNG tương đương Employee voice! Ở câu Q363, đáp án A và B viết giống hệt nhau chỉ đảo đúng chủ ngữ: Employee voice mới là bên \"follows up\" (phản hồi lại xem ý kiến đã dẫn tới thay đổi gì).",
      items: [
        {
          cid: "Q112",
          role: "Có tương đương không?",
          diffWords: ["Is an open door policy equivalent"],
          ansWords: ["No", "does not ensure employees feel heard"],
          note: "Không — open door không đảm bảo nhân viên thấy được lắng nghe"
        },
        {
          cid: "Q363",
          role: "Khác nhau chỗ nào?",
          diffWords: ["How is employee voice different"],
          ansWords: ["Employee voice follows up"],
          note: "Employee voice mới có bước follow up (tránh bẫy A đảo ngược!)"
        }
      ]
    },
    {
      id: "G22",
      tier: 2,
      badge: "Cùng chủ đề · Khác góc hỏi",
      title: "Stakeholders trong Risk Management & Fair Competition",
      tip: "Stakeholders ngay từ đầu (at the beginning) → thể hiện cam kết accountability & transparency; Stakeholders từ đa phòng ban (diverse areas) → thêm góc nhìn (more perspectives). Fair competition: hỏi Why important → builds user trust; hỏi ethical benefit → lowering costs.",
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
        }
      ]
    },
    {
      id: "G23",
      tier: 2,
      badge: "Khung chuẩn AI & Bẫy phủ định",
      title: "AI Standards (ISO / Montreal / Beijing) & Câu hỏi phủ định hay dính bẫy",
      tip: "Tiêu chuẩn quốc tế AI governance → ISO/IEC 42001; inclusive & responsible → Montreal Declaration; nhấn mạnh R&D → Beijing AI Principles (có Montreal làm bẫy!). Bẫy phủ định: NOT common consideration → Humanity; Code of ethics NOT applicable → Data subjects; Q368 nhớ chọn cả \"Delete any erroneous data\"!",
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
          cid: "Q222",
          role: "Bẫy NOT (Ethical frameworks)",
          diffWords: ["NOT a common consideration"],
          ansWords: ["Humanity"],
          note: "Privacy, Security, Transparency đều phổ biến → loại trừ còn Humanity"
        },
        {
          cid: "Q055",
          role: "Bẫy NOT (Code of ethics)",
          diffWords: ["not be applicable"],
          ansWords: ["Data subjects"],
          note: "Code of ethics áp dụng cho đội ngũ nội bộ, KHÔNG áp dụng cho Data subjects"
        },
        {
          cid: "Q368",
          role: "Bẫy phản trực giác (Chọn 2)",
          diffWords: ["ethically problematic", "Select two"],
          ansWords: ["Manipulate data", "Delete any erroneous data"],
          note: "Tự ý xóa dữ liệu lỗi (Delete erroneous data) cũng là hành vi có vấn đề đạo đức!"
        }
      ]
    }
  ]
};
