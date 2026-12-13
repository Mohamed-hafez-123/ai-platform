(function () {
  var form = document.getElementById('regForm');
  var msg = document.getElementById('formMsg');
  if (!form || !msg) return;

  function setMsg(text, type) {
    msg.textContent = text;
    msg.className = 'form-msg' + (type ? ' ' + type : '');
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    var name = form.name.value.trim();
    var phone = form.phone.value.replace(/[\s\-()]/g, '');
    var grade = form.grade.value;

    if (name.length < 3) {
      setMsg('اكتب الاسم كامل (٣ حروف على الأقل).', 'err');
      form.name.focus();
      return;
    }
    if (!/^0?1[0-9]{9}$/.test(phone)) {
      setMsg('رقم الموبايل مش مظبوط — اكتب ١١ رقم يبدأ بـ 01.', 'err');
      form.phone.focus();
      return;
    }
    if (!grade) {
      setMsg('اختار الصف من القائمة.', 'err');
      form.grade.focus();
      return;
    }

    setMsg('تم استلام البيانات — ' + name + '، ' + grade + '. (نموذج توضيحي: البيانات مش بتتبعت ولا بتتخزن.)', 'ok');
    form.reset();
  });
})();
