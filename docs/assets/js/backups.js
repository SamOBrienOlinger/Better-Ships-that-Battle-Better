/* Back up all eight logbooks and charts together, without sending files anywhere. */
(() => {
    'use strict';
    window.setupBackups = (store, names, restored) => {
        const dialog = document.querySelector('#backups');
        const find = id => dialog.querySelector('#' + id);
        const file = find('file');
        const feedback = find('save-feedback');
        const confirm = find('replacement');
        const normalNote = find('save-note').textContent;
        let pending, revision = 0;

        function describe(data) {
            const slots = Object.values(data.captains);
            const playing = slots.filter(c => c.battle?.shotsFired).length;
            const total = slots.reduce((n, c) => n + c.results.length, 0);
            return (data.active ? names.get(data.active) + ' · ' : '') +
                playing + ' in progress · ' + total + ' completed';
        }
        function clear() {
            revision++;
            pending = null;
            confirm.hidden = true;
            feedback.textContent = '';
            file.value = '';
        }
        dialog.addEventListener('close', clear);
        document.querySelectorAll('[data-backups]').forEach(button => {
            button.onclick = () => {
                clear();
                find('save-count').textContent = describe(store.data);
                find('save-note').textContent = store.warning || normalNote;
                dialog.showModal();
            };
        });
        find('download').onclick = () => {
            const blob = new Blob([store.exportJSON()], {type: 'application/json'});
            const link = document.createElement('a');
            link.href = URL.createObjectURL(blob);
            link.download = 'pirate-queens-' + new Date().toISOString().slice(0, 10) + '.json';
            dialog.append(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(link.href), 60000);
            feedback.textContent = 'Keep the JSON file to restore all eight queens on another device.';
        };
        find('upload').onclick = () => { clear(); file.click(); };
        file.onchange = async () => {
            const chosen = file.files[0];
            if (!chosen) return;
            const request = ++revision;
            try {
                if (chosen.size > window.PirateSaves.MAX_BYTES) {
                    throw new Error('Choose a save file of 2 MB or less.');
                }
                const text = await chosen.text();
                if (revision !== request) return;
                pending = store.parseImport(text);
                find('file-summary').textContent = describe(pending);
                confirm.hidden = false;
                find('cancel-import').focus();
            } catch (error) {
                if (request === revision) feedback.textContent = error.message + ' Nothing changed.';
            }
        };
        find('cancel-import').onclick = () => { clear(); find('upload').focus(); };
        find('replace').onclick = () => {
            if (!pending) return;
            if (!store.restore(pending)) {
                feedback.textContent = 'Could not import this save. Your current progress is unchanged.';
                return;
            }
            clear();
            find('save-count').textContent = describe(store.data);
            find('save-note').textContent = normalNote;
            feedback.textContent = 'Save imported. Your captains and logbooks are ready.';
            restored();
            dialog.querySelector('.close').focus();
        };
    };
})();
