---
title: "Chính sách xử lý thông tin cá nhân"
description: "Cách Spin the Name xử lý email góp ý và thời hạn lưu giữ, những gì được lưu trong trình duyệt của bạn, các công ty xử lý email và trang, cùng cách gửi yêu cầu."
effective: 2026-11-07
reviewed: true
updated: 2026-11-21
---

Người vận hành Spin the Name (spinthename.net) có bí danh Pin đặt chính sách xử lý thông tin cá nhân này để cho biết trang web này xử lý thông tin cá nhân nào, vì mục đích gì và khi nào xóa.
Người vận hành chỉ được hiển thị với bí danh Pin.

## 1. Mục đích xử lý thông tin cá nhân

Người vận hành xử lý thông tin cá nhân để đọc và trả lời các góp ý gửi qua email.

## 2. Thông tin cá nhân được xử lý

Khi bạn gửi email liên hệ, người vận hành nhận hai thứ sau:

- Địa chỉ email của người gửi
- Nội dung viết trong email

Trang web này không có đăng ký thành viên, đăng nhập hay mẫu góp ý.
Việc gửi email là do bạn quyết định, và không gửi email thì vẫn dùng được vòng quay.
Danh sách bạn nhập vào vòng quay được lưu trên trình duyệt của bạn, mã của trang không gửi lên máy chủ, và đã nêu riêng ở mục 3.
Thông tin kết nối mà Cloudflare xử lý khi bạn mở trang được nêu ở mục 7.

## 3. Thứ được lưu trên trình duyệt và liên kết chia sẻ

Danh sách bạn nhập được lưu trong vùng lưu trữ của trình duyệt (localStorage), và mã của trang không có đoạn nào gửi danh sách này qua mạng.
Việc quay cũng diễn ra bên trong trình duyệt; lịch sử quay và kết quả không được lưu, chỉ còn trong khi trang đang mở.

Trang này lưu các giá trị sau trên trình duyệt:

- Toàn bộ nội dung ô nhập mục trên trang chủ (tên lưu là stn.items.v1), cùng với một danh sách trước đó nằm trong cùng mục đã lưu. (Danh sách trước đó là danh sách của bạn ngay trước khi bạn sửa danh sách được chia sẻ rồi ghi đè lên danh sách đã lưu, hoặc ngay trước khi bấm ‘Xáo trộn’ hay ‘Xóa danh sách’. Khi hoàn tác, danh sách hiện tại và danh sách trước đó đổi chỗ cho nhau. Giải thích chi tiết nằm ở phần ‘Danh sách trước đó’ bên dưới.)
- Cài đặt Âm thanh, Giảm chuyển động, và thứ tự xem lịch sử quay (Mới nhất trước hoặc Theo thứ tự đã quay) (tên lưu là stn.prefs.v1; bản thân lịch sử không được lưu)
- Danh sách ở trang Thứ tự thuyết trình và trang Thực đơn bữa trưa (mỗi trang lưu riêng), cùng với một danh sách trước đó của từng trang nằm trong cùng mục đã lưu

Để kiểm tra việc lưu có dùng được không, trang ghi tạm một giá trị tên stn.probe rồi xóa ngay.
Nếu trình duyệt chặn việc lưu hoặc vùng lưu trữ đã đầy, vòng quay vẫn dùng được, nhưng khi đóng trang thì danh sách sẽ mất.
Trình duyệt có thể tự xóa dữ liệu đã lưu sau một khoảng thời gian, và cách xóa có thể theo cài đặt mà người dùng đã đặt.

### Danh sách trước đó

Danh sách trước đó là một danh sách cũ hơn do trình duyệt giữ lại, để có thể khôi phục bằng các nút hoàn tác trong khung mục (ví dụ ‘Hoàn tác về trước khi xáo trộn’, ‘Hoàn tác về trước khi xóa’ hoặc ‘Hoàn tác về danh sách trước của tôi’). Nó được lưu trong cùng mục đã lưu với danh sách.
Danh sách trước đó được tạo trong ba trường hợp sau:

- Khi bạn sửa một danh sách được chia sẻ trong ô nhập và lần đầu ghi đè danh sách đã lưu của mình, thì danh sách đã lưu lúc đó trở thành danh sách trước đó, nếu có và khác với văn bản vừa sửa.
- Khi bạn bấm ‘Xáo trộn’ và thứ tự thay đổi, văn bản có trong ô nhập ngay trước lúc bấm trở thành danh sách trước đó.
- Khi bạn bấm ‘Xóa danh sách’ mà ô nhập không trống, văn bản có trong ô nhập ngay trước lúc bấm trở thành danh sách trước đó.

Khi bạn đang xem một danh sách được chia sẻ mà bấm ‘Xáo trộn’ hoặc ‘Xóa danh sách’, thì được xử lý như trường hợp thứ nhất. Vì vậy, danh sách trở thành danh sách trước đó là danh sách đã lưu của bạn, chứ không phải văn bản trong ô nhập, và chỉ được tạo khi có danh sách đã lưu và khác với văn bản mới.
Khi bấm ‘Xáo trộn’ mà có ít hơn hai mục, hoặc tất cả mục trùng tên nên thứ tự không đổi, và khi bấm ‘Xóa danh sách’ lúc ô nhập không có ký tự nào (ô chỉ có khoảng trắng hoặc dòng trống được coi là không trống), thì không có danh sách trước đó mới được tạo và danh sách trước đó đang có vẫn giữ nguyên.
Chỉ giữ một danh sách trước đó: khi một danh sách trước đó mới được tạo, nó thay thế danh sách trước đó cũ, và danh sách trước đó cũ hơn nữa không còn được giữ ở đâu cả.
Bấm nút hoàn tác sẽ đổi chỗ danh sách hiện tại và danh sách trước đó.
Khi bạn tự sửa hoặc làm trống danh sách đã lưu của mình trong ô nhập, danh sách trước đó vẫn giữ nguyên (lần đầu sửa một danh sách được chia sẻ thì xử lý như trường hợp thứ nhất ở trên: nếu trước đó đã có danh sách được lưu và khác với văn bản vừa sửa, thì danh sách trước đó được tạo mới), và trang này không có nút nào chỉ xóa danh sách trước đó.
Danh sách trước đó nằm trong cùng mục đã lưu với danh sách, nên khi trình duyệt xóa dữ liệu đã lưu của trang này, cả hai cùng bị xóa; điều này cũng được nêu ở mục 5.

### Liên kết chia sẻ

Khi bấm ‘Sao chép liên kết chia sẻ’, các mục đang có trên vòng quay sẽ được đưa vào liên kết sau dấu ‘#’.
Tiêu chuẩn HTTP (RFC 9110) nêu rằng phần sau dấu ‘#’ của địa chỉ không được gửi trong yêu cầu.
Cùng tiêu chuẩn đó nêu rằng phần này có thể được trình duyệt và các tiện ích mở rộng hay tập lệnh chạy theo phản hồi của trang nhìn thấy.
Mã của trang chỉ chứa tập lệnh của chính trang, và không tải tập lệnh từ địa chỉ khác.

Ai mở liên kết chia sẻ đều thấy danh sách trong đó, nên đừng đưa vào liên kết những tên bạn không muốn tiết lộ.
Mở một danh sách được chia sẻ không làm thay đổi danh sách đã lưu của bạn; nhưng nếu bạn sửa danh sách được chia sẻ trong ô nhập, thì từ lúc đó nó trở thành danh sách của bạn trên trình duyệt này và thay thế danh sách bạn đã lưu trước đó.
Danh sách đã lưu trước đó không bị xóa: nó được giữ lại làm một danh sách trước đó, và nút ‘Khôi phục danh sách trước của tôi’ có thể đưa nó về.
Bấm nút đó sẽ đổi chỗ hai danh sách, nên danh sách vừa sửa trở thành danh sách trước đó, và nút đó đổi thành ‘Quay lại danh sách vừa sửa’.
Khi bạn đang xem danh sách được chia sẻ mà dùng ‘Xáo trộn’ để đổi thứ tự, hoặc bấm ‘Xóa danh sách’, thì được xử lý giống như sửa trong ô nhập, và danh sách đã đổi trở thành danh sách đã lưu của bạn trên trình duyệt này.
Lúc đó ‘Xóa danh sách’ làm trống danh sách được chia sẻ trên màn hình và cũng làm trống danh sách đã lưu của bạn; nếu bạn đã có một danh sách đã lưu không trống, nó sẽ còn lại làm danh sách trước đó.

## 4. Trẻ em

Trang này không nhắm tới trẻ em dưới 14 tuổi làm người dùng chính.
Người đại diện hợp pháp (법정대리인) của trẻ em dưới 14 tuổi có thể yêu cầu xem và các yêu cầu khác đối với thông tin cá nhân của trẻ theo cách nêu ở mục 11.

## 5. Thời hạn lưu giữ và xóa

Người vận hành sẽ xóa email góp ý (địa chỉ người gửi và nội dung) sau 6 tháng kể từ ngày đã trả lời.
Email góp ý chưa được trả lời sẽ bị xóa sau 6 tháng kể từ ngày nhận.
Email góp ý đã hết thời hạn lưu giữ sẽ bị xóa không chậm trễ.
Xóa nghĩa là xóa email khỏi tài khoản Gmail chỉ dùng cho trang này, nơi email đó được lưu.
Các bản ghi mà Cloudflare và Google giữ theo quy định riêng của họ nằm ngoài thời hạn trên; bản ghi chuyển tiếp email của Cloudflare được nêu ở mục 7.

Danh sách và cài đặt trên trình duyệt không phải thông tin người vận hành lưu giữ; chúng nằm lại trên trình duyệt của bạn.
Khi bạn tự sửa hoặc xóa danh sách trong ô nhập, danh sách trước đó vẫn giữ nguyên.
Khi bạn xem danh sách của mình mà ‘Xáo trộn’ đổi thứ tự hoặc ‘Xóa danh sách’ làm trống ô nhập, danh sách ngay trước lúc bấm trở thành danh sách trước đó và được giữ trên trình duyệt này, nên danh sách bị xóa bằng ‘Xóa danh sách’ cũng được giữ làm danh sách trước đó.
Khi đang xem danh sách được chia sẻ, danh sách đã lưu của bạn sẽ trở thành danh sách trước đó như đã nêu ở trên.
Trang này không có nút nào chỉ xóa danh sách trước đó.
Danh sách và danh sách trước đó là một mục dữ liệu đã lưu, nên khi trình duyệt xóa dữ liệu đã lưu của trang này, cả hai cùng bị xóa.

## 6. Chia sẻ cho người khác

Người vận hành không chuyển email góp ý cho người hay công ty nào khác, cũng không bán chúng.
Việc các đơn vị chuyển tiếp và lưu giữ email xử lý thế nào được nêu riêng ở mục 7.

## 7. Các đơn vị xử lý email và trang

Để chuyển tiếp email và cung cấp trang, trang này dùng Cloudflare; để lưu email góp ý, trang dùng Gmail của Google.
Phần mô tả dưới đây về cách từng công ty xử lý thông tin lấy từ tài liệu mà công ty đó công bố.

### Cloudflare: chuyển tiếp email

Email gửi tới [contact@spinthename.net](mailto:contact@spinthename.net) được Cloudflare Email Routing nhận và chuyển tới tài khoản Gmail mà người vận hành chỉ dùng cho trang này.
Tài liệu của Cloudflare nói bản ghi chuyển tiếp email gồm người gửi, người nhận, tiêu đề, mã thư và kết quả xử lý; dữ liệu này có thể tra cứu trong 31 ngày qua và được giữ trong thời gian đó.

### Cloudflare: cung cấp trang

Trang được thiết lập để các tệp trang được tải lên Cloudflare và Cloudflare gửi chúng tới người truy cập.
Chính sách bảo mật của Cloudflare (có hiệu lực từ ngày 4 tháng 11 năm 2025) nói rằng Cloudflare xử lý các tương tác của những người truy cập hoặc sử dụng website của khách hàng Cloudflare.
Thông tin đó có thể gồm địa chỉ IP, dữ liệu định tuyến lưu lượng và thông tin cấu hình hệ thống, và chính sách không giới hạn ở những thứ này.
Cloudflare gọi phần dữ liệu cung cấp cho khách hàng qua bảng điều khiển hoặc giao diện trực tuyến khác là "Customer Logs".
Cũng chính sách đó nói rằng, với thông tin cá nhân Cloudflare thu thập, về nguyên tắc Cloudflare là "data controller" (bên kiểm soát dữ liệu), còn với một số dữ liệu, gồm Customer Logs và nội dung đi qua mạng của Cloudflare hoặc trong một số trường hợp được lưu trên đó, Cloudflare là "data processor" (bên xử lý dữ liệu).
Phụ lục xử lý dữ liệu (Data Processing Addendum) của Cloudflare ghi khách hàng là "Controller" (bên kiểm soát) hoặc "Processor" (bên xử lý thay cho một Controller khác), còn Cloudflare là "Processor" (hoặc "sub-Processor", bên xử lý phụ).
Chính sách này không ghi thời hạn lưu giữ bằng một số ngày cố định; thay vào đó ghi là khoảng thời gian phù hợp với mục đích kinh doanh nêu ở mục 3 của chính sách, hoặc khoảng thời gian cần thiết để thực hiện nghĩa vụ pháp lý.

### Nơi Cloudflare lưu thông tin

Cloudflare là công ty toàn cầu có trụ sở tại Hoa Kỳ, nói rằng thông tin chủ yếu được lưu tại Hoa Kỳ và Khu vực Kinh tế Châu Âu (EEA), và có thể được chuyển đi hoặc truy cập từ khắp nơi trên thế giới, kể cả các nước khác nơi Tập đoàn Cloudflare hoạt động.
Với dữ liệu cá nhân chuyển từ EEA, Thụy Sĩ hoặc Vương quốc Anh sang Hoa Kỳ, Cloudflare nói rằng họ dựa vào chứng nhận theo EU-U.S. Data Privacy Framework, Swiss-U.S. Data Privacy Framework và UK Extension to the EU-U.S. DPF, và dựa vào điều khoản hợp đồng chuẩn (standard contractual clauses, 표준계약조항) nếu các chứng nhận này hết hiệu lực hoặc không còn hợp lệ.
Phụ lục dành cho người dùng Hàn Quốc của Cloudflare (có hiệu lực từ ngày 13 tháng 7 năm 2026) liệt kê các nước mà thông tin cá nhân được chuyển tới Cloudflare, Inc. và công ty con: Hoa Kỳ, Vương quốc Anh, Singapore, Úc, Đức, Bồ Đào Nha, Pháp, Nhật Bản, Canada, Hà Lan, Các Tiểu vương quốc Ả Rập Thống nhất, Ấn Độ, Mexico, Malaysia và Thụy Điển.

### Google: lưu email góp ý

Email góp ý được chuyển tiếp được lưu trong tài khoản Gmail mà người vận hành chỉ dùng cho trang này.
Chính sách quyền riêng tư của Google (có hiệu lực từ ngày 16 tháng 10 năm 2026) nói rằng Google thu thập nội dung người dùng tạo, tải lên hoặc nhận từ người khác khi sử dụng dịch vụ, bao gồm email họ viết và nhận.
Vì vậy, email góp ý gửi tới tài khoản Gmail của người vận hành được xử lý theo chính sách của Google.
Google cũng nói rằng họ có máy chủ trên khắp thế giới nên thông tin có thể được xử lý tại máy chủ ngoài nước nơi người dùng sinh sống, và dù xử lý ở đâu, họ áp dụng cùng các biện pháp bảo vệ như đã ghi trong chính sách.

## 8. Biện pháp an toàn

Trang này không có cơ sở dữ liệu phía máy chủ.
Nơi duy nhất người vận hành lưu email góp ý là một tài khoản Gmail dành riêng cho trang này.
Tài khoản Gmail này đã bật xác minh hai bước.
Tài khoản Cloudflare dùng để quản lý trang, tên miền và chuyển tiếp email cũng đã bật xác minh hai bước.

## 9. Cookie và công nghệ tương tự

Mã của trang không có đoạn nào đọc hoặc ghi cookie.
Tính năng lưu trữ trên trình duyệt mà mã của trang dùng chỉ là localStorage, và các giá trị nó lưu được nêu ở mục 3.

## 10. Quảng cáo và thông tin hành vi

Hiện tại trang không dùng quảng cáo và công cụ phân tích.
Mã của trang không có mã quảng cáo hay phân tích, và cũng không tải tập lệnh từ địa chỉ khác.
Trước khi đưa quảng cáo vào, chính sách này sẽ được sửa trước.

## 11. Quyền của chủ thể thông tin và cách thực hiện

Người đã gửi email cho người vận hành có thể yêu cầu xem, sửa hoặc xóa thông tin cá nhân của mình mà người vận hành đang giữ, yêu cầu dừng xử lý, và rút lại sự đồng ý đã đưa.
Nếu GDPR áp dụng, còn có các quyền hạn chế xử lý, phản đối xử lý và chuyển dữ liệu theo quy định của GDPR; các yêu cầu này cũng gửi theo cách tương tự.
Hãy gửi mọi yêu cầu tới [contact@spinthename.net](mailto:contact@spinthename.net), giống như khi bạn gửi góp ý.
Không cần đăng ký tài khoản hay điền mẫu.
Cũng có thể gửi yêu cầu qua người đại diện.
Luật Bảo vệ thông tin cá nhân (개인정보 보호법) và Nghị định hướng dẫn thi hành (시행령) quy định: khi nhận yêu cầu xem thì phải cho xem trong vòng 10 ngày; khi nhận yêu cầu sửa, xóa hoặc đình chỉ xử lý thì phải thông báo kết quả đã thực hiện trong vòng 10 ngày kể từ ngày nhận.
Người vận hành trả lời các yêu cầu xem, sửa, xóa, đình chỉ xử lý và yêu cầu tương tự trong vòng 10 ngày kể từ ngày nhận được.

Để người vận hành dễ tìm email của bạn, hãy gửi yêu cầu từ địa chỉ bạn đã dùng để gửi góp ý trước đó và ghi kèm ngày bạn đã gửi.
Vì mã của trang không gửi danh sách và cài đặt của vòng quay cho người vận hành, nên bạn tự thay đổi chúng.
Sửa trong ô nhập được lưu tự động; ‘Xáo trộn’ và ‘Xóa danh sách’ được lưu ngay khi bạn bấm; còn cài đặt được lưu khi bạn bấm nút ‘Âm thanh’ hoặc ‘Giảm chuyển động’, và khi bạn đổi thứ tự xem lịch sử quay (‘Mới nhất trước’ hoặc ‘Theo thứ tự đã quay’).
Khi tự sửa hoặc xóa danh sách của mình trong ô nhập, danh sách trước đó vẫn giữ nguyên.
Với danh sách của mình, khi làm trống ô nhập bằng ‘Xóa danh sách’ hoặc đổi thứ tự bằng ‘Xáo trộn’, danh sách ngay trước lúc bấm trở thành danh sách trước đó và được giữ trên trình duyệt này; danh sách bị xóa bằng ‘Xóa danh sách’ cũng được giữ như vậy (khi đang xem danh sách được chia sẻ, danh sách đã lưu của bạn sẽ trở thành danh sách trước đó).
Trang không có nút nào chỉ xóa danh sách trước đó.
Xóa dữ liệu của trang này trong trình duyệt sẽ xóa danh sách và danh sách trước đó cùng lúc.
Cloudflare nói rằng nếu người dùng cuối yêu cầu Cloudflare thực hiện một yêu cầu về quyền, Cloudflare sẽ hướng người đó đến trang web của khách hàng mà họ đã sử dụng.

## 12. Người phụ trách bảo vệ thông tin và liên hệ

Các câu hỏi, khiếu nại và yêu cầu về thông tin cá nhân xin gửi email tới người phụ trách bảo vệ thông tin cá nhân.

- Người phụ trách bảo vệ thông tin cá nhân: Pin, người vận hành trang này
- Liên hệ: [contact@spinthename.net](mailto:contact@spinthename.net)

## 13. Cách khắc phục khi quyền lợi bị xâm phạm

Nếu cần báo cáo hoặc tư vấn về việc bị xâm phạm thông tin cá nhân, bạn có thể liên hệ các cơ quan dưới đây.

- Ủy ban Hòa giải Tranh chấp Thông tin cá nhân (개인정보분쟁조정위원회): (không cần mã vùng) 1833-6972, [www.kopico.go.kr](https://www.kopico.go.kr)
- Trung tâm tiếp nhận báo cáo xâm phạm thông tin cá nhân (개인정보침해 신고센터, thuộc 한국인터넷진흥원 KISA): (không cần mã vùng) 118, [privacy.kisa.or.kr](https://privacy.kisa.or.kr/main.do)
- Hệ thống báo cáo tội phạm mạng của Cảnh sát Quốc gia Hàn Quốc (경찰청 사이버범죄 신고시스템): (không cần mã vùng) 182, [ecrm.police.go.kr](https://ecrm.police.go.kr/minwon/main)

Nếu GDPR áp dụng, bạn cũng có thể khiếu nại tới cơ quan giám sát bảo vệ dữ liệu.

## 14. Thay đổi chính sách này

Khi chính sách này thay đổi, ngày thay đổi sẽ được hiển thị trên trang này.
Ngày có hiệu lực và ngày sửa đổi gần nhất được tự động hiển thị dưới tiêu đề trang.
