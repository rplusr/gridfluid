// Run in InDesign: File > Scripts > Other Script... Saves an .indd beside every .idml.
(function () {
    var root = Folder.selectDialog("Choose the unzipped templates folder");
    if (!root) return;
    var done = 0, failed = [];
    function walk(folder) {
        var items = folder.getFiles();
        for (var i = 0; i < items.length; i++) {
            var f = items[i];
            if (f instanceof Folder) { walk(f); continue; }
            if (!/^[^.].*\.idml$/i.test(decodeURI(f.name))) continue;
            var target = File(f.fsName.replace(/\.idml$/i, ".indd"));
            if (target.exists) { failed.push(decodeURI(f.name) + " (an .indd already exists)"); continue; }
            try {
                var doc = app.open(f, true);
                doc.save(target);
                doc.close(SaveOptions.NO);
                done++;
            } catch (e) { failed.push(decodeURI(f.name) + ": " + e); }
        }
    }
    walk(root);
    alert(done + " saved as .indd" + (failed.length ? "\nNot saved:\n" + failed.join("\n") : ""));
})();
