---
title: "Cách hoạt động"
description: "Cách vòng quay Spin the Name quyết định kết quả trước khi quay, vì sao mọi mục có xác suất như nhau, cách nhập mục, lưu danh sách và dùng liên kết chia sẻ."
reviewed: false
updated: 2026-11-23
---

Trang này tóm tắt cách vòng quay Spin the Name quyết định kết quả, xác suất được chọn của từng mục, cửa sổ kết quả và cách nhập mục, cũng như cách danh sách được lưu và chia sẻ.

## Cách quyết định kết quả

Kết quả được quyết định trước khi vòng quay bắt đầu chạy. Hình ảnh vòng quay chỉ cho thấy kết quả đó. Giá trị quyết định kết quả là số ngẫu nhiên an toàn do trình duyệt tạo ra. Khi đổi số này thành số thứ tự của mục, mỗi số thứ tự được chia cho cùng một số giá trị. Phần giá trị còn dư sau khi chia không được dùng mà bị bỏ đi và rút lại, để không có số nào dễ xuất hiện hơn số khác. Vị trí vòng quay dừng trong ô kết quả cũng do số ngẫu nhiên an toàn quyết định, và tránh vùng gần đường biên giữa các ô, nên kim không bao giờ dừng đúng trên vạch ngăn giữa hai ô. Trên trang [Thứ tự thuyết trình](/vi/presentation-order/), nút **Rút tất cả một lần** không có vòng quay, nhưng cũng dùng số ngẫu nhiên an toàn để xáo trộn toàn bộ danh sách một lần và quyết định thứ tự.

## Xác suất được chọn

Các ô có kích thước bằng nhau, và mọi mục trên vòng quay đều có xác suất được chọn như nhau (ví dụ có 6 mục thì mỗi mục là một phần sáu). Nếu cùng một tên được ghi ở hai dòng, tên đó chiếm hai ô, nên xác suất gấp đôi so với tên chỉ ghi một dòng. Số vòng quay, vị trí dừng trong ô và vị trí dừng của lần quay trước đều không ảnh hưởng đến mục nào được chọn. Với **Rút tất cả một lần** trên trang thứ tự thuyết trình, mọi thứ tự có thể xảy ra đều có cùng xác suất. Khi rút lần lượt từng mục rồi loại mục vừa được chọn, kết quả cũng phân bố như vậy.

## Quay và cửa sổ kết quả

Bấm chuột hoặc chạm ngón tay vào vòng quay để quay. Vòng quay quay nhanh rồi chậm dần và dừng sau 4,5 giây. Lúc này kim ở cạnh phải chỉ vào bên trong ô kết quả. Ô được chọn sáng lên, các ô khác tối đi, và ô được chọn có viền trắng. Ngay sau đó cửa sổ kết quả mở ra, hiển thị tên được chọn và các nút.

- **Quay lại**: đóng cửa sổ và quay ngay lại với cùng danh sách.
- **Loại ra rồi quay lại**: chỉ xóa dòng vừa được chọn khỏi ô nhập, rồi quay ngay lại với các mục còn lại. Các dòng khác có cùng tên vẫn giữ nguyên. Nếu danh sách không mở từ liên kết chia sẻ, dòng bị loại cũng bị xóa ngay khỏi danh sách đã lưu trong trình duyệt này. Sau khi đóng cửa sổ, không dùng được nút này cho kết quả đó nữa.
- Cửa sổ đóng bằng nút × , phím Esc hoặc bấm ra ngoài cửa sổ. Ô đã được chọn vẫn được tô sáng cho đến khi quay lần sau, khi danh sách thay đổi, hoặc khi bấm **Rút tất cả một lần** trên trang thứ tự thuyết trình.

### Không cần chờ hết vòng quay

Nếu không muốn chờ, hãy nhấn Esc khi đang quay, hoặc bấm lại vào vòng quay sau khi nó đã quay được 0,5 giây. Kết quả vẫn là kết quả đã được quyết định từ đầu. Khi bật **Giảm chuyển động**, bấm vào vòng quay sẽ không làm vòng quay quay nữa; ô kết quả chuyển ngay tới vị trí kim chỉ. Lúc đầu, chuyển động đang bật, và nút có thể tắt nó. Khi bạn đổi bằng nút, lựa chọn đó được lưu. Nếu bật giảm chuyển động khi vòng quay đang quay, vòng quay cũng kết thúc ngay và có kết quả. Kết quả luôn được quyết định theo cùng một cách, dù có bật giảm chuyển động hay không.

### Âm thanh

**Âm thanh** mặc định tắt. Khi bật, mỗi lần kim qua một ô sẽ có một tiếng "tách" ngắn, và khi vòng quay dừng sẽ có một tiếng báo. Nếu trang bị ẩn khi vòng quay kết thúc (ví dụ bạn chuyển sang thẻ khác), thì không có tiếng báo.

## Nhập mục

Ghi tên hoặc món vào ô **Mục (mỗi dòng một mục)**, mỗi dòng một mục. Vòng quay đưa tối đa 200 mục lên và hiển thị số mục cùng giới hạn, ví dụ "6 / 200". Dòng trống và dòng không có ký tự nhìn thấy được sẽ bị bỏ qua và không bao giờ được chọn. Khoảng trắng ở đầu và cuối dòng bị xóa, và khoảng trắng liên tiếp giữa các chữ được gộp thành một. Vì vậy " Minjun " và "Minjun" là cùng một tên. Mục thứ 201 trở đi vẫn nằm trong ô nhập và được lưu cùng, nhưng không lên vòng quay và có thông báo. Khi xóa mục phía trước, dòng tiếp theo sẽ được đưa lên.

Mỗi mục tối đa 80 ký tự. Dòng dài hơn 80 ký tự không bị bỏ đi mà chỉ giữ 80 ký tự đầu, và có thông báo. Độ dài được đếm theo ký tự nhìn thấy, nên một biểu tượng cảm xúc ghép nhiều hình (như emoji gia đình) được tính là một ký tự và không bị cắt giữa chừng. Trình duyệt không hỗ trợ cách đếm này có thể đếm và cắt khác đi. Mục đã cắt được dùng trên vòng quay, trong kết quả và trong liên kết chia sẻ. Ô nhập vẫn giữ chữ bạn đã gõ. Mục có nhiều biểu tượng cảm xúc hoặc ký hiệu đặc biệt có thể bị cắt ngắn hơn 80 ký tự.

Tên quá dài để vừa ô sẽ hiện "…" ở cuối trên vòng quay, nhưng ô nhập và lịch sử vẫn có đầy đủ tên. Cửa sổ kết quả sẽ cao thêm, đến chiều cao màn hình, để hiển thị tên lớn. Nếu vẫn chưa đủ, chữ sẽ nhỏ lại, và trên màn hình rất nhỏ bạn có thể cuộn trong cửa sổ. Khi có quá nhiều mục, các ô quá hẹp nên vòng quay chỉ hiện màu, không hiện tên, và có thông báo rằng danh sách nằm trong ô nhập. Giữa các ô có viền trắng, nên không phân biệt ô chỉ bằng màu.

### Xáo trộn và xóa danh sách

Hai nút **Xáo trộn** và **Xóa danh sách** nằm bên phải tiêu đề của ô mục, và thay đổi toàn bộ danh sách cùng lúc. **Xáo trộn** chỉ đổi thứ tự các dòng nằm trên vòng quay. Chữ trong từng dòng không đổi. Dòng trống, dòng không có chữ và dòng vượt quá 200 mục giữ nguyên vị trí. Thứ tự mới được tạo bằng cùng số ngẫu nhiên an toàn. Thứ tự mới hiện ngay trong ô nhập và trên vòng quay, nhưng vòng quay không quay. Xác suất của từng mục không đổi, vì số ngẫu nhiên quyết định kết quả chỉ nhìn số lượng mục, không nhìn vị trí ô hay chữ. Nếu có ít hơn hai mục, sẽ hiện thông báo cần ít nhất hai mục để xáo trộn. Nếu mọi mục đều cùng một tên nên đổi thứ tự không làm chữ nào khác đi, sẽ hiện thông báo không có thứ tự khác để xáo trộn. Trong cả hai trường hợp, danh sách không thay đổi.

**Xóa danh sách** làm trống toàn bộ chữ trong ô nhập và lưu ngay. Danh sách trống cũng là danh sách đã được lưu, nên khi làm mới trang sẽ không quay lại danh sách mẫu. Hai nút này không hỏi xác nhận, bấm là thực hiện ngay. Nếu bấm **Xóa danh sách** khi ô nhập không có chữ nào, không có gì thay đổi, chỉ ô nhập được chọn. Ô chỉ có khoảng trắng hoặc dòng trống được coi là chưa trống, và sẽ bị xóa. Khi danh sách của bạn thay đổi vì **Xáo trộn** hoặc **Xóa danh sách**, danh sách trước lúc bấm được giữ lại làm danh sách trước, và nút hoàn tác hiện ở phần mục. Nút này là **Hoàn tác về trước khi xáo trộn** hoặc **Hoàn tác về trước khi xóa**. Khi bấm nút này, danh sách hiện tại và danh sách trước đổi chỗ cho nhau, và nhãn đổi thành **Quay lại thứ tự đã xáo trộn** hoặc **Xóa lại**.

Khi vòng quay đang quay, hai nút này bị làm mờ và bấm cũng không có tác dụng. Hai nút nằm trong phần mục, nên ở chế độ toàn màn hình sẽ không hiện. Hai nút có trên mọi trang có vòng quay, kể cả trang thứ tự thuyết trình. Trên trang thứ tự thuyết trình, **Rút tất cả một lần** không đổi danh sách, khác với **Xáo trộn** làm thay đổi danh sách thật. Trong trình duyệt không lưu được dữ liệu, các thao tác hoàn tác vẫn dùng được trong khi trang đang mở, nhưng khi làm mới trang thì danh sách trước chỉ có trên trang này sẽ mất.

## Lưu và chia sẻ

### Những gì được giữ trong trình duyệt này

Danh sách bạn nhập được lưu trong trình duyệt này, và mỗi khi sửa sẽ được lưu lại tự động. Trang chủ, trang thứ tự thuyết trình và trang thực đơn bữa trưa không dùng chung danh sách với nhau, mỗi trang lưu danh sách riêng. Các bản ngôn ngữ khác nhau của cùng một trang dùng chung một danh sách. Danh sách trước cũng có riêng cho từng trang, giống danh sách, và các bản ngôn ngữ của cùng một trang dùng chung. Khi bạn sửa danh sách được chia sẻ trong ô nhập để ghi đè danh sách đã lưu của mình, danh sách đã lưu trước đó được giữ làm danh sách trước, và danh sách trước được lưu trong cùng mục với danh sách. **Xáo trộn** và **Xóa danh sách** cũng lưu ngay khi bấm, và trước khi bấm, danh sách lúc đó được giữ làm danh sách trước. Cài đặt âm thanh và giảm chuyển động được lưu ngay khi bấm nút, còn thứ tự xem lịch sử quay (**Mới nhất trước** hoặc **Theo thứ tự rút**) được lưu ngay khi đổi. Khác với danh sách, các cài đặt này dùng chung cho toàn bộ trang web. Khi làm mới trang, danh sách, cài đặt âm thanh, cài đặt giảm chuyển động và thứ tự xem lịch sử vẫn được giữ, và danh sách trước cũng vẫn còn sau khi làm mới trang. Lịch sử quay và kết quả không được lưu nên sẽ mất. Nếu trình duyệt chặn việc lưu hoặc bộ nhớ đã đầy, vòng quay vẫn dùng được, và sẽ có một thông báo khi không lưu được danh sách. Trình duyệt cũng có thể tự xóa dữ liệu đã lưu sau một thời gian, và việc này có thể tùy theo thiết lập của bạn. Danh sách quan trọng nên được ghi lại riêng.

### Liên kết chia sẻ

Để gửi danh sách cho người khác, hãy bấm **Sao chép liên kết chia sẻ**. Các mục đang có trên vòng quay được đưa vào địa chỉ của liên kết, nên ai mở liên kết cũng sẽ thấy danh sách đó. Đừng đưa vào nội dung không muốn người khác thấy. Nếu liên kết dài hơn 2.000 ký tự, sẽ có thêm cảnh báo rằng một số ứng dụng có thể cắt bớt liên kết dài. Liên kết được tạo từ địa chỉ của trang đang xem. Vì vậy liên kết tạo ở trang thực đơn bữa trưa sẽ mở ra trang thực đơn bữa trưa. Trước khi sao chép, trình duyệt tự giải mã liên kết vừa tạo. Nếu các mục không trở lại đầy đủ, liên kết sẽ không được sao chép, và có thông báo rằng danh sách quá lớn để đưa vào liên kết chia sẻ. Thông báo này cũng có thể hiện ở trình duyệt không giải nén được liên kết, dù danh sách không lớn. Khi mở liên kết, danh sách trong liên kết được hiển thị, nhưng danh sách đã lưu của người mở vẫn không đổi. Nếu người đó đã có danh sách đã lưu, có thể bấm **Xem danh sách đã lưu của tôi** để quay về danh sách của mình. Tuy nhiên, nếu sửa danh sách được chia sẻ trong ô nhập, danh sách đã sửa sẽ thay thế danh sách đã lưu trước đó. Danh sách cũ không bị xóa mà được giữ làm danh sách trước, và có thể khôi phục bằng nút **Hoàn tác về danh sách trước của tôi**. Khi hoàn tác, danh sách vừa sửa được chuyển vào vị trí danh sách trước, và nút đó đổi thành **Quay lại danh sách vừa sửa**, nên mỗi lần bấm, hai danh sách đổi chỗ cho nhau. Khi lần đầu sửa và lưu một danh sách được chia sẻ, danh sách trước chỉ được tạo nếu bạn đã có danh sách đã lưu và nội dung đó khác với nội dung vừa sửa. **Xáo trộn** và **Xóa danh sách** cũng tạo danh sách trước. Khi bạn đã có danh sách của riêng mình và tiếp tục sửa bằng tay trong ô nhập, danh sách trước được giữ nguyên. Chỉ có một danh sách trước: nếu bạn sửa thêm một danh sách được chia sẻ khác để ghi đè, hoặc bấm **Xáo trộn** hay **Xóa danh sách**, danh sách trước sẽ bị thay và danh sách trước đó không còn. Loại mục bằng **Loại ra rồi quay lại** trong danh sách được chia sẻ thì không được lưu, nên danh sách đã lưu vẫn giữ nguyên. Nếu liên kết bị hỏng hoặc không mở được, sẽ có thông báo và trang hiện danh sách đã lưu của người mở (hoặc danh sách mẫu nếu chưa có).

Ví dụ, nếu danh sách đã lưu của bạn là Minjun, Seoyeon, Jiwoo. Khi mở cùng danh sách bằng liên kết chia sẻ và Minjun được rút ra, rồi bấm **Loại ra rồi quay lại** trong cửa sổ kết quả, thì danh sách đã lưu vẫn là Minjun, Seoyeon, Jiwoo. Còn khi mở danh sách bình thường, không qua liên kết chia sẻ và Minjun được rút ra, rồi bấm cùng nút đó, thì Minjun bị xóa khỏi danh sách đã lưu, nên lần mở sau chỉ còn Seoyeon và Jiwoo.

Tóm tắt bốn trường hợp chính:

- Chỉ mở liên kết chia sẻ thì danh sách đã lưu không đổi.
- Loại mục bằng **Loại ra rồi quay lại** trong danh sách đã nhận thì danh sách đã lưu không đổi.
- Sửa danh sách đã nhận trực tiếp trong ô nhập thì danh sách đã sửa được lưu và thay thế danh sách cũ. Danh sách cũ được giữ làm danh sách trước. **Xáo trộn** hoặc **Xóa danh sách** trên danh sách đã nhận cũng được xử lý như sửa trực tiếp: danh sách đã thay đổi trở thành danh sách đã lưu của bạn, và nếu danh sách đã lưu trước đó khác với nội dung mới thì nó được giữ làm danh sách trước. **Xóa danh sách** còn làm trống cả danh sách đã lưu của bạn cùng với danh sách đang hiện trên màn hình.
- Loại mục trong danh sách của chính bạn (không mở từ liên kết) thì danh sách đã thu gọn được lưu ngay trong trình duyệt này.

### Trang web tự gửi gì

Trang web không có chức năng gửi danh sách đến nơi khác, và không dùng cookie. Clipboard chỉ được dùng để đưa liên kết vào khi bấm **Sao chép liên kết chia sẻ**, và trang không đọc nội dung trên clipboard. Khi người nhận mở liên kết, danh sách trong liên kết cũng không được gửi về trang web. Phần này chỉ nói về bản thân trang web. Để biết cách xử lý dữ liệu cá nhân nói chung, xem [Chính sách xử lý thông tin cá nhân](/vi/privacy/).

## Bàn phím và trình đọc màn hình

Khi dùng bàn phím, nhấn Tab để tới vòng quay, rồi nhấn Enter hoặc Space để quay. Chỗ đang được chọn sẽ có viền. Nhấn Tab lần đầu sẽ hiện liên kết "Chuyển tới nội dung chính". Khi cửa sổ kết quả mở, nút **Quay lại** được chọn sẵn, và có thể đóng cửa sổ bằng phím Esc. Tên được chọn hiện bằng chữ trong cửa sổ. Tuy vậy, chưa thử nghiệm bằng trình đọc màn hình thực tế. Trên trang thứ tự thuyết trình, sau vòng quay, Tab sẽ lần lượt tới **Rút từng cái** và **Rút tất cả một lần**. Cửa sổ "Thứ tự thuyết trình" mở ra với nút **Rút lại** được chọn sẵn, và khi đóng cửa sổ thì nút **Rút tất cả một lần** được chọn. Danh sách số trong cửa sổ này cũng chưa thử nghiệm bằng trình đọc màn hình thực tế.

## Chia nhóm

Trang chia nhóm (/vi/pair-picker/) chia tên thành nhóm sau khi bạn nhập tên và chọn số người trong mỗi nhóm. Mỗi dòng ghi một tên. Chọn số người trong mỗi nhóm từ 2, 3, 4, 5 hoặc 6, hoặc nhập số trực tiếp. Mỗi lần bấm **Chia nhóm**, tên được xáo trộn và các nhóm được chia lại. Chênh lệch số người giữa nhóm đông nhất và nhóm ít nhất không quá 1 người. Người còn dư được xếp vào nhóm một cách ngẫu nhiên. Chia nhóm không lưu danh sách và kết quả trong trình duyệt này, nên khi rời khỏi trang thì danh sách và kết quả sẽ biến mất.

## Yêu cầu

Vòng quay cần bật JavaScript để quay. Khi JavaScript tắt, sẽ có thông báo yêu cầu bật lại. Nút **Âm thanh** và **Toàn màn hình** chỉ hiện khi trình duyệt hỗ trợ các tính năng đó. Giao diện sáng hoặc tối theo cài đặt của thiết bị, và trang không có nút đổi riêng. Liên kết chia sẻ thường nén danh sách vào trong liên kết, nên nếu trình duyệt của người nhận không giải nén được, liên kết sẽ không mở được.
