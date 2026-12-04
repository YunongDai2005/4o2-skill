mergeInto(LibraryManager.library, {
  O4O2_Run: function (targetPtr, questionPtr) {
    // Copy both strings before returning to C#.
    var target = UTF8ToString(targetPtr);
    var question = UTF8ToString(questionPtr);

    function complete(result) {
      SendMessage(target, "On4O2Result", result);
    }

    if (typeof window.run4O2 !== "function") {
      complete(JSON.stringify({ ok: false, code: "bridge_unavailable" }));
      return;
    }
    window.run4O2(question, complete);
  }
});
