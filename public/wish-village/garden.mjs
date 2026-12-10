import { createVillage, shapedOrnamentLimit } from './scene.mjs';

const maximum = 23;
const ornamentLimit = 3;
const previewOrnamentCount = 850;
const adminTestRequested = new URLSearchParams(window.location.search).has('admin-test');
const overviewRequested = new URLSearchParams(window.location.search).has('overview');
let adminTestAllowed = false;
const liveGarden = new URLSearchParams(window.location.search).has('live');
const api = liveGarden ? '/api/wish-tree-test?mode=live' : '/api/wish-tree-test';
const giftAction = { action: 'open-gift', label: '🎁 선물 상자 열기', color: 'amber' };
const seoulDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit'
});
const demoGiftKey = date => 'wish-garden-demo-gift:' + date;
const byId = id => document.getElementById(id);
const entry = byId('entry');
const plantDialog = byId('modal-plant');
const detailDialog = byId('modal-tree-detail');
const overviewList = byId('overview-list');
const editWishForm = byId('edit-wish-form');
const editedWish = byId('edited-wish');
const celebration = byId('celebration');
const giftCelebration = byId('gift-celebration');
const dialogs = [entry, plantDialog, detailDialog, celebration, giftCelebration, overviewList];
const growthCells = byId('growth-cells');
const nearButton = byId('near-action');
const giftStatus = byId('gift-status');
const maxPreview = byId('max-preview');
const sampleTrees = [17, 10, 22, 6, 2].map((ownWater, slot) => ({ slot, ownWater, friendWater: [7, 5, 11, 3, 2][slot] }));
const empty = () => ({ trees: [], mine: null, targets: [], watered: [] });
const growthOf = tree => Math.min(maximum, tree?.ownWater ?? 0);
const treeAt = slot => garden.trees.find(tree => tree.slot === slot);
const testTreeSlot = 10;

let mode = 'entry';
let garden = overviewRequested ? empty() : { ...empty(), trees: sampleTrees };
let preview = false;
let busy = false;
let nearby = -1;
let selected = -1;
let lastActionLabel = '';
let canPlay = false;

const directions = {
    ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
    KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right'
};

for (let day = 1; day <= maximum; day++) {
    const cell = document.createElement('span');
    cell.setAttribute('aria-hidden', 'true');
    growthCells.append(cell);
}

function toast(message) {
    const item = document.createElement('span');
    item.className = 'glass-panel toast';
    item.textContent = message;
    byId('toast-container').replaceChildren(item);
    setTimeout(() => item.remove(), 3200);
}

function actionFor(slot) {
    if (overviewRequested) return null;
    const tree = treeAt(slot);
    if (!tree) return garden.mine ? null : { action: 'plant', label: '🌱 소원 나무 심기', color: 'emerald' };
    if (slot === garden.mine?.slot) {
        if (mode === 'live' && adminTestAllowed && (garden.watered.includes(slot) || growthOf(tree) >= maximum)) {
            return { action: 'test-water', label: '💧 관리자 테스트로 물주기', color: 'sky' };
        }
        if (growthOf(tree) >= maximum) return { label: '성장 완료' };
        if (mode === 'live' && garden.watered.includes(slot)) return { label: '오늘 물주기 완료 ✓' };
        return { action: 'water', label: '💧 소원 나무에 물주기', color: 'sky' };
    }
    if (mode === 'live') {
        if (!garden.mine) return { label: '먼저 내 소원 나무를 심어 주세요' };
        if (garden.watered.includes(slot)) return { label: '오늘 장식 달기 완료 ✓' };
        if (!garden.targets.includes(slot)) return { label: '오늘의 장식 대상이 아닙니다' };
    }
    return { action: 'decorate', label: '🎁 장식 달아주기', color: 'amber' };
}

function decorationSlots() {
    if (mode !== 'live') {
        return garden.trees.filter(tree => tree.slot !== garden.mine?.slot).map(tree => tree.slot);
    }
    return garden.targets.filter(slot => !garden.watered.includes(slot));
}

function renderActionLabel(button, action) {
    button.textContent = action?.label ?? '';
    if (!action?.action) return;
    const key = document.createElement('kbd');
    key.className = 'action-key';
    key.textContent = 'R';
    button.append(key);
}

function showNearby(slot, nearGift = village.isNearGift()) {
    nearby = slot;
    const action = !canPlay || preview ? null : nearGift ? giftAction : slot < 0 ? null : actionFor(slot);
    const label = action?.label ?? '';
    if (label === lastActionLabel) return;
    lastActionLabel = label;
    nearButton.hidden = !label;
    nearButton.disabled = !action?.action;
    renderActionLabel(nearButton, action);
    nearButton.className = 'action ' + (action?.color ?? 'quiet');
}

function canPreviewGrowth() {
    return adminTestAllowed && mode === 'admin-test' && !overviewRequested;
}

function adminGift() {
    const date = seoulDate.format(new Date());
    const points = Number(sessionStorage.getItem(demoGiftKey(date)));
    return { date, openedPoints: points >= 1 && points <= 5 ? points : null };
}

function syncView() {
    const own = treeAt(garden.mine?.slot);
    const shownGrowth = preview ? maximum : growthOf(own);
    const targets = decorationSlots();
    byId('player-label').textContent = overviewRequested ? '관리자 전체 현황' : mode === 'admin-test' ? '관리자 테스트' : mode === 'live' ? garden.name + ' 님' : '12월 소원나무 이벤트';
    byId('planted-count').textContent = garden.trees.length + ' / ' + village.capacity + '그루';
    byId('my-tree-status').textContent = own ? (growthOf(own) === maximum ? '성장 완료' : growthOf(own) + '단 성장') : '심기 가능';
    byId('ornament-count').textContent = mode === 'live' ? targets.length + ' / ' + ornamentLimit + '회' : '반복 체험';
    byId('growth').hidden = !own && !preview;
    const gift = garden.gift;
    const giftPoints = mode === 'admin-test' ? gift?.openedPoints ?? 0 : own?.giftPoints ?? 0;
    const points = (own?.ownWater ?? 0) * 3 + (own?.ornamentsGiven ?? 0) + (own?.friendWater ?? 0) + giftPoints;
    giftStatus.hidden = !gift;
    if (gift) {
        let status = '정원에서 찾아보세요';
        if (!own) status = '내 나무를 심으면 등장해요';
        else if (gift.openedPoints !== null) status = `열기 완료 · +${gift.openedPoints}점`;
        else if (preview) status = '성장 미리보기를 닫아 주세요';
        giftStatus.querySelector('strong').textContent = status;
    }
    byId('growth-label').textContent = shownGrowth + ' / ' + maximum + '단' + (own && !preview ? ' · ' + points + '점' : '');
    growthCells.setAttribute('aria-valuenow', String(shownGrowth));
    Array.from(growthCells.children).forEach((cell, index) => cell.classList.toggle('filled', index < shownGrowth));
    byId('leave').hidden = overviewRequested;
    byId('leave').textContent = mode === 'admin-test' ? '테스트 다시 시작' : '로그아웃';
    byId('find-target').hidden = overviewRequested || !targets.length || preview;
    byId('open-admin-test').hidden = !adminTestAllowed || mode === 'admin-test';
    byId('find-target').textContent = mode === 'live' ? '🎁 오늘 장식할 나무 찾기' : '🎁 장식 체험하기';
    maxPreview.hidden = !canPreviewGrowth();
    maxPreview.textContent = preview ? '최대 성장 미리보기 닫기' : '23일 성장·장식 미리보기';
    maxPreview.setAttribute('aria-pressed', String(preview));

    const previewSlot = garden.mine?.slot ?? 10;
    const trees = preview
        ? [...garden.trees.filter(tree => tree.slot !== previewSlot), { slot: previewSlot, ownWater: maximum, friendWater: previewOrnamentCount }]
        : garden.trees;
    village.updateTrees(trees, garden.mine, preview ? [] : targets);
    village.updateGift(own && !preview && gift?.openedPoints === null ? gift.date : null);
    showNearby(nearby);
    if (detailDialog.open) renderDetail();
}

function setSceneEnabled() {
    canPlay = !dialogs.some(dialog => dialog.open);
    village.setEnabled(canPlay);
    showNearby(nearby);
}

function showDialog(dialog) {
    const error = dialog.querySelector('[role="alert"]');
    if (error) error.hidden = true;
    if (!dialog.open) dialog.showModal();
    setSceneEnabled();
}

function pick(slot) {
    if (preview || busy || slot < 0) return;
    selected = slot;
    if (treeAt(slot)) {
        renderDetail();
        showDialog(detailDialog);
    } else if (overviewRequested) {
        return;
    } else if (!garden.mine) {
        byId('wish-input').value = '';
        showDialog(plantDialog);
    } else {
        toast('이미 내 소원 나무를 심었어요.');
    }
}

function renderOverviewMetrics(list, tree) {
    const metrics = [
        ['물주기', (tree.ownWater ?? 0) + '회'],
        ['받은 장식', (tree.friendWater ?? 0) + '개'],
        ['준 장식', (tree.ornamentsGiven ?? 0) + '개'],
        ...(tree.giftPoints === undefined ? [] : [['선물 상자 점수', tree.giftPoints + '점']]),
        ['총점', tree.score + '점'],
    ];
    list.replaceChildren(...metrics.map(([label, value]) => {
        const item = document.createElement('div');
        const name = document.createElement('dt');
        const count = document.createElement('dd');
        name.textContent = label;
        count.textContent = value;
        item.append(name, count);
        return item;
    }));
}

function renderDetail() {
    const tree = treeAt(selected);
    if (!tree) {
        detailDialog.close();
        return;
    }
    const mine = selected === garden.mine?.slot;
    if (!mine) editWishForm.hidden = true;
    const editing = !editWishForm.hidden;
    const action = actionFor(selected);
    byId('detail-owner').textContent = mine ? '내 소원 나무' : '동료의 소원 나무';
    byId('detail-stats').textContent = '성장 ' + growthOf(tree) + '/' + maximum + '단 · 장식 ' + (tree.friendWater ?? 0) + '개';
    byId('detail-wish').textContent = mine ? garden.mine.wish : '';
    byId('detail-wish').hidden = !mine || editing;
    byId('edit-wish').hidden = !mine || editing;
    byId('edit-wish').disabled = busy;
    const button = byId('detail-action');
    if (overviewRequested) {
        byId('detail-owner').textContent = tree.ownerName + ' 님의 소원 나무';
        byId('detail-stats').textContent = (tree.slot + 1) + '번 자리 · 성장 ' + growthOf(tree) + '/' + maximum + '단';
        const metrics = byId('detail-overview-metrics');
        renderOverviewMetrics(metrics, tree);
        metrics.hidden = false;
        byId('detail-wish').textContent = tree.wish;
        byId('detail-wish').hidden = false;
        button.hidden = true;
        return;
    }
    button.hidden = editing;
    renderActionLabel(button, action);
    button.className = 'action ' + (action.color ?? 'quiet');
    button.disabled = !action.action || busy;
}

function launchFireworks(fireworks, origins, delay = 0) {
    fireworks.replaceChildren();
    const colors = ['#facc15', '#fda4af', '#6ee7b7', '#93c5fd', '#f0abfc'];
    origins.forEach(([x, y], burst) => {
        for (let ray = 0; ray < 18; ray++) {
            const particle = document.createElement('span');
            const angle = ray / 18 * Math.PI * 2;
            const distance = 45 + ray % 4 * 20;
            particle.style.cssText = `left:${x}%;top:${y}%;--x:${Math.cos(angle) * distance}px;--y:${Math.sin(angle) * distance}px;--color:${colors[(burst + ray) % colors.length]};--delay:${delay + burst * .36}s`;
            fireworks.append(particle);
        }
    });
}

function celebrateGrowth(slot) {
    if (detailDialog.open) detailDialog.close();
    village.focus(slot);
    launchFireworks(byId('fireworks'), [[20, 30], [76, 24], [48, 46], [11, 65], [87, 60]]);
    showDialog(celebration);
}

function celebrateGift(points) {
    byId('gift-reward').textContent = `+${points}점`;
    launchFireworks(byId('gift-fireworks'), [[23, 27], [77, 24], [13, 54], [87, 56], [49, 17]], .37);
    showDialog(giftCelebration);
}

async function send(action) {
    const response = await fetch(api, action ? {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(action)
    } : { cache: 'no-store' });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? '잠시 후 다시 시도해 주세요.');
    return data;
}

async function run(operation) {
    if (busy) return;
    busy = true;
    try {
        await operation();
    } catch (error) {
        const message = document.querySelector('dialog[open] [role="alert"]');
        if (message) {
            message.hidden = false;
            message.textContent = error.message;
        } else {
            toast(error.message);
        }
    } finally {
        busy = false;
        syncView();
    }
}

function tryNearbyAction() {
    if (!canPlay || preview || busy) return;
    const gift = garden.gift;
    if (!village.isNearGift() || !gift || gift.openedPoints !== null) {
        tryAction(nearby);
        return;
    }
    void run(async () => {
        if (mode === 'admin-test') {
            const today = adminGift();
            garden = { ...garden, gift: today };
            if (gift.date !== today.date) throw new Error('오늘의 선물 상자 위치가 바뀌었어요. 다시 찾아 주세요.');
            if (today.openedPoints === null) {
                today.openedPoints = 1 + Math.floor(Math.random() * 5);
                sessionStorage.setItem(demoGiftKey(today.date), String(today.openedPoints));
            }
        } else {
            try {
                garden = await send({ action: 'open-gift', date: gift.date });
            } catch (error) {
                const latest = await send().catch(() => null);
                if (latest?.signedIn) garden = latest;
                throw error;
            }
        }
        celebrateGift(garden.gift.openedPoints);
    });
}

function tryAction(slot) {
    if (preview || busy || slot < 0) return;
    const action = actionFor(slot)?.action;
    if (action === 'test-water') {
        startAdminTest();
        tryAction(testTreeSlot);
    } else if (action === 'plant') {
        pick(slot);
    } else if (action === 'water' || action === 'decorate') {
        void run(async () => {
            const before = growthOf(treeAt(slot));
            if (mode === 'live') {
                garden = await send({ action, slot });
            } else {
                const own = action === 'water';
                garden = {
                    ...garden,
                    trees: garden.trees.map(tree => {
                        if (tree.slot === slot) return {
                            ...tree,
                            ownWater: (tree.ownWater ?? 0) + Number(own),
                            friendWater: (tree.friendWater ?? 0) + Number(!own)
                        };
                        if (!own && tree.slot === garden.mine?.slot) return { ...tree, ornamentsGiven: (tree.ornamentsGiven ?? 0) + 1 };
                        return tree;
                    })
                };
            }
            if (action === 'water' && before === maximum - 1 && growthOf(treeAt(slot)) === maximum) {
                celebrateGrowth(slot);
                return;
            }
            toast(action === 'water'
                ? '💧 물을 줬어요. 내 나무 성장 ' + growthOf(treeAt(slot)) + '/' + maximum + '단'
                : '🎁 동료 나무에 장식을 달았어요! · 장식 ' + (treeAt(slot)?.friendWater ?? 0) + '개');
        });
    }
}

let village;
function showOverview(trees) {
    if (!village || mode === 'overview') return;
    mode = 'overview';
    garden = { ...empty(), trees };
    const items = [...trees].sort((first, second) => first.slot - second.slot).map(tree => {
        const item = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'action quiet';
        button.textContent = (tree.slot + 1) + '번 · ' + tree.ownerName;
        button.addEventListener('click', () => {
            overviewList.close();
            village.focus(tree.slot);
            pick(tree.slot);
        });
        const wish = document.createElement('p');
        wish.textContent = tree.wish;
        const metrics = document.createElement('dl');
        metrics.className = 'overview-metrics';
        renderOverviewMetrics(metrics, tree);
        item.append(button, metrics, wish);
        return item;
    });
    byId('overview-trees').replaceChildren(...items);
    byId('overview-empty').hidden = items.length > 0;
    byId('open-overview-list').hidden = false;
    entry.close();
    setSceneEnabled();
    syncView();
}

if (overviewRequested) {
    byId('login-form').hidden = true;
    entry.querySelector('h2').textContent = '관리자 전체 현황';
    entry.querySelector('.modal-heading p').textContent = '이벤트 관리의 전체 현황에서 정원을 열어 주세요.';
    byId('player-stats').hidden = true;
    byId('btn-find-mine').hidden = true;
    document.body.classList.add('overview-mode');
}

function startAdminTest() {
    if (!adminTestAllowed || busy) return;
    if (detailDialog.open) detailDialog.close();
    mode = 'admin-test';
    garden = {
        ...empty(),
        trees: [...sampleTrees, { slot: testTreeSlot, ownWater: 0 }],
        mine: { slot: testTreeSlot, wish: '2027년 소원 테스트' },
        ...(!liveGarden && { gift: adminGift() }),
    };
    preview = false;
    if (entry.open) entry.close();
    setSceneEnabled();
    syncView();
    village.resetView();
}

window.addEventListener('message', event => {
    if (window.parent === window || event.source !== window.parent || event.origin !== window.location.origin) return;
    if (overviewRequested) {
        if (event.data?.type === 'wish-garden-overview' && Array.isArray(event.data.trees)) showOverview(event.data.trees);
        return;
    }
    if (event.data?.type !== 'wish-garden-admin-test' || typeof event.data.allowed !== 'boolean' ||
        adminTestAllowed === event.data.allowed) return;
    adminTestAllowed = event.data.allowed;
    if (!village) return;
    if (adminTestRequested && adminTestAllowed) startAdminTest();
    else if (!adminTestAllowed && mode === 'admin-test') window.location.reload();
    else syncView();
});

try {
    await import('./three-r128.min.js');
    village = createVillage(byId('canvas-container'), { onPick: pick, onNear: showNearby, overview: overviewRequested });
} catch (error) {
    console.error(error);
    byId('loading-error').hidden = false;
    byId('loading-error').textContent = '3D 정원을 불러오지 못했어요. 페이지를 새로고침하거나 WebGL을 지원하는 브라우저로 열어 주세요.';
    byId('login-submit').disabled = true;
    entry.close();
    entry.showModal();
    entry.addEventListener('cancel', event => event.preventDefault());
}

if (village) {
    entry.close();
    showDialog(entry);
    byId('login-submit').disabled = adminTestRequested;
    if (adminTestRequested && adminTestAllowed) startAdminTest();
    else syncView();
    entry.addEventListener('cancel', event => event.preventDefault());

    if (overviewRequested && window.parent !== window) {
        window.parent.postMessage({ type: 'wish-garden-overview-ready' }, window.location.origin);
    }
    setInterval(async () => {
        if (document.hidden || busy) return;
        if (mode === 'admin-test' && !liveGarden) {
            const gift = adminGift();
            if (garden.gift?.date !== gift.date || garden.gift?.openedPoints !== gift.openedPoints) {
                garden = { ...garden, gift };
                syncView();
            }
            return;
        }
        if (mode !== 'live') return;
        const atStart = garden;
        try {
            const data = await send();
            if (garden !== atStart || busy || mode !== 'live') return;
            if (data.signedIn) {
                garden = data;
                syncView();
            } else {
                mode = 'entry';
                garden = { ...empty(), trees: sampleTrees };
                preview = false;
                syncView();
                showDialog(entry);
            }
        } catch { /* Keep the last shared garden during a temporary connection failure. */ }
    }, 8000);

    byId('leave').addEventListener('click', () => {
        if (busy) return;
        if (mode === 'admin-test') {
            if (!liveGarden) sessionStorage.removeItem(demoGiftKey(seoulDate.format(new Date())));
            startAdminTest();
        } else if (mode === 'live') {
            void run(async () => {
                await send({ action: 'logout' });
                mode = 'entry';
                garden = { ...empty(), trees: sampleTrees };
                preview = false;
                showDialog(entry);
            });
        }
    });
    byId('login-form').addEventListener('submit', event => {
        event.preventDefault();
        if (adminTestRequested) return;
        const fields = Object.fromEntries(new FormData(event.currentTarget));
        void run(async () => {
            byId('loading-error').hidden = true;
            const data = await send({ action: 'login', ...fields });
            if (!data.signedIn) throw new Error('직원 로그인 정보를 확인해 주세요.');
            mode = 'live';
            garden = data;
            preview = false;
            entry.close();
        });
    });
    byId('plant-form').addEventListener('submit', event => {
        event.preventDefault();
        const wish = byId('wish-input').value.trim();
        if (!wish) return;
        const slot = selected;
        void run(async () => {
            garden = mode === 'live'
                ? await send({ action: 'plant', slot, wish })
                : { ...garden, trees: [...garden.trees, { slot }], mine: { slot, wish } };
            plantDialog.close();
            village.focus(slot);
            toast('🎄 나만의 소원 나무를 심었어요!');
        });
    });

    dialogs.forEach(dialog => dialog.addEventListener('close', setSceneEnabled));
    byId('open-overview-list').addEventListener('click', () => showDialog(overviewList));
    detailDialog.addEventListener('close', () => { editWishForm.hidden = true; });
    document.querySelectorAll('[data-close]').forEach(button => {
        button.addEventListener('click', () => button.closest('dialog').close());
    });
    byId('detail-action').addEventListener('click', () => tryAction(selected));
    byId('open-admin-test').addEventListener('click', startAdminTest);
    byId('edit-wish').addEventListener('click', () => {
        if (busy || selected !== garden.mine?.slot) return;
        detailDialog.querySelector('[role="alert"]').hidden = true;
        editedWish.value = garden.mine.wish;
        editWishForm.hidden = false;
        renderDetail();
        editedWish.focus();
    });
    byId('cancel-wish-edit').addEventListener('click', () => {
        editWishForm.hidden = true;
        detailDialog.querySelector('[role="alert"]').hidden = true;
        renderDetail();
        byId('edit-wish').focus();
    });
    editWishForm.addEventListener('submit', event => {
        event.preventDefault();
        const slot = selected;
        if (busy || slot !== garden.mine?.slot) return;
        const wish = editedWish.value.trim();
        const error = detailDialog.querySelector('[role="alert"]');
        error.hidden = true;
        if (!wish || wish.length > editedWish.maxLength) {
            error.textContent = '소원을 1~150자로 입력해 주세요.';
            error.hidden = false;
            editedWish.focus();
            return;
        }
        const save = byId('save-wish-edit');
        const cancel = byId('cancel-wish-edit');
        save.disabled = cancel.disabled = true;
        void run(async () => {
            try {
                garden = mode === 'live'
                    ? await send({ action: 'edit-wish', slot, wish })
                    : { ...garden, mine: { ...garden.mine, wish } };
                editWishForm.hidden = true;
                renderDetail();
                detailDialog.querySelector('.close').focus();
            } finally {
                save.disabled = cancel.disabled = false;
            }
        });
    });
    nearButton.addEventListener('click', tryNearbyAction);
    byId('btn-find-mine').addEventListener('click', () => {
        if (garden.mine) village.focus(garden.mine.slot);
        else toast('눈밭에 있는 빈 화단을 눌러 내 나무를 심어 보세요.');
    });
    byId('find-target').addEventListener('click', () => {
        const [slot] = decorationSlots();
        if (slot === undefined) return;
        village.focus(slot);
        pick(slot);
    });
    maxPreview.addEventListener('click', () => {
        if (busy || !canPreviewGrowth()) return;
        preview = !preview;
        syncView();
        if (preview) {
            village.focus(garden.mine?.slot ?? 10);
            toast(`모양 장식 ${shapedOrnamentLimit}개 · 작은 전구 ${previewOrnamentCount - shapedOrnamentLimit}개`);
        }
    });
    byId('zoom-in').addEventListener('click', () => village.zoom(-3));
    byId('zoom-out').addEventListener('click', () => village.zoom(3));

    window.addEventListener('keydown', event => {
        if (event.target instanceof HTMLElement && event.target.matches('input, textarea')) return;
        if (event.code === 'KeyR' && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey && (canPlay || (detailDialog.open && editWishForm.hidden))) {
            event.preventDefault();
            if (detailDialog.open) tryAction(selected);
            else tryNearbyAction();
        }
        const direction = directions[event.code];
        if (!canPlay || !direction) return;
        event.preventDefault();
        village.setDirection(direction, true);
    });
    window.addEventListener('keyup', event => {
        const direction = directions[event.code];
        if (direction) village.setDirection(direction, false);
    });
    window.addEventListener('blur', () => {
        village.setEnabled(false);
        setSceneEnabled();
    });
    document.querySelectorAll('[data-direction]').forEach(button => {
        const direction = button.dataset.direction;
        button.addEventListener('pointerdown', event => {
            if (!canPlay) return;
            button.setPointerCapture(event.pointerId);
            village.setDirection(direction, true);
        });
        button.addEventListener('lostpointercapture', () => village.setDirection(direction, false));
        button.addEventListener('keydown', event => {
            if (event.code === 'Space' || event.code === 'Enter') village.setDirection(direction, true);
        });
        button.addEventListener('keyup', event => {
            if (event.code === 'Space' || event.code === 'Enter') village.setDirection(direction, false);
        });
        button.addEventListener('blur', () => village.setDirection(direction, false));
    });

    const joystick = byId('joystick');
    let joystickOrigin = null;
    joystick.addEventListener('pointerdown', event => {
        if (!canPlay || joystickOrigin) return;
        joystickOrigin = { x: event.clientX, y: event.clientY, id: event.pointerId };
        joystick.setPointerCapture(event.pointerId);
    });
    joystick.addEventListener('pointermove', event => {
        if (joystickOrigin?.id !== event.pointerId) return;
        const dx = event.clientX - joystickOrigin.x;
        const dy = event.clientY - joystickOrigin.y;
        const length = Math.max(24, Math.hypot(dx, dy));
        village.setStick(dx / length, dy / length);
        joystick.style.setProperty('--dx', (dx / length * 24) + 'px');
        joystick.style.setProperty('--dy', (dy / length * 24) + 'px');
    });
    joystick.addEventListener('lostpointercapture', () => {
        joystickOrigin = null;
        village.setStick(0, 0);
        joystick.style.removeProperty('--dx');
        joystick.style.removeProperty('--dy');
    });
}
