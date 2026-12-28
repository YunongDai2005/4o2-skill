mergeInto(LibraryManager.library, {
  O4O2_Run: function (targetPtr, cuePtr) {
    var target = UTF8ToString(targetPtr);
    var done = function (value) { SendMessage(target, "On4O2Result", value); };
    if (!cuePtr || typeof window.run4O2 !== "function") return done('{"ok":false}');
    window.run4O2(UTF8ToString(cuePtr), done);
  }
});
