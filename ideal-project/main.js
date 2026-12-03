document.addEventListener("DOMContentLoaded", () => {
  const buttons = document.querySelectorAll(".start-button");

  buttons.forEach((button) => {
    button.addEventListener("click", () => {
      const role = button.dataset.role;

      if (role === "seller") {
        // 판매자는 아이디어 등록 페이지로 이동합니다.
        window.location.href = "seller.html";
        return;
      }

      // 구매자는 맞춤 아이디어 추천 페이지로 이동합니다.
      window.location.href = "buyer-recommend.html";
    });
  });
});
