mergeInto(LibraryManager.library, {
  $O4O2Bridge: {
    completeFor: function (target) {
      return function (result) {
        SendMessage(target, "On4O2Result", result);
      };
    },
    run: function (targetPtr, questionPtr, autoAuthorize) {
      // Copy both strings before returning to C#.
      var complete = O4O2Bridge.completeFor(UTF8ToString(targetPtr));
      var question = UTF8ToString(questionPtr);
      if (typeof window.run4O2 !== "function") {
        complete(JSON.stringify({ ok: false, code: "bridge_unavailable" }));
        return;
      }
      window.run4O2(question, complete, autoAuthorize);
    }
  },
  O4O2_Run__deps: ["$O4O2Bridge"],
  O4O2_Run: function (targetPtr, questionPtr) {
    O4O2Bridge.run(targetPtr, questionPtr, true);
  },
  O4O2_RunWithOptions__deps: ["$O4O2Bridge"],
  O4O2_RunWithOptions: function (targetPtr, questionPtr, autoAuthorize) {
    O4O2Bridge.run(targetPtr, questionPtr, autoAuthorize !== 0);
  },
  O4O2_Connect__deps: ["$O4O2Bridge"],
  O4O2_Connect: function (targetPtr) {
    var complete = O4O2Bridge.completeFor(UTF8ToString(targetPtr));
    if (typeof window.connect4O2 !== "function") {
      complete(JSON.stringify({ ok: false, code: "bridge_unavailable" }));
      return;
    }
    window.connect4O2(complete);
  }
});
