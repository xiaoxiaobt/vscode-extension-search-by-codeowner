"use strict";
// Search by Code Owner - Main TypeScript
(() => {
    'use strict';
    // Get VSCode API
    const vscode = window.acquireVsCodeApi();
    // DOM elements
    const searchByOwnerBtn = document.getElementById('searchByOwnerBtn');
    const fileCodeOwner = document.getElementById('fileCodeOwner');
    const activeFileDisplay = document.getElementById('activeFileDisplay');
    const codeOwnerInput = document.getElementById('codeOwnerInput');
    const codeOwnerDropdown = document.getElementById('codeOwnerDropdown');
    const dropdownToggle = document.getElementById('dropdownToggle');

    const reloadCodeOwnersBtn = document.getElementById('reloadCodeOwners');
    const hideGitIgnoreToggle = document.getElementById('hideGitIgnore');
    const statusLiveRegion = document.getElementById('statusLiveRegion');
    // State
    let hasCodeOwnersFile = false;
    let allOwners = [];
    let filteredOwners = [];
    let selectedOwner = '';
    let isDropdownOpen = false;
    let hideGitIgnoreFiles = true; // Default to true
    const showBody = () => {
        document.body.style.visibility = 'visible';
    };
    // Initialize the interface
    const initialize = () => {
        setupEventListeners();
        requestActiveFileInfo();
        requestCodeOwners();
        updateButtonState(); // Set initial disabled state
    };
    if (document.readyState === 'complete') {
        showBody();
    }
    else {
        window.addEventListener('load', showBody, { once: true });
    }
    const setupEventListeners = () => {
        // Search functionality
        searchByOwnerBtn?.addEventListener('click', searchByCodeOwner);
        // Reload functionality
        reloadCodeOwnersBtn?.addEventListener('click', reloadCodeOwners);
        // Searchable dropdown handlers
        codeOwnerInput?.addEventListener('input', onInputChange);
        codeOwnerInput?.addEventListener('focus', onInputFocus);
        codeOwnerInput?.addEventListener('blur', onInputBlur);
        codeOwnerInput?.addEventListener('keydown', onInputKeydown);
        dropdownToggle?.addEventListener('click', onDropdownToggle);
        // Hide git ignore toggle
        hideGitIgnoreToggle?.addEventListener('change', onHideGitIgnoreToggle);
        // Close dropdown when clicking outside
        document.addEventListener('click', onDocumentClick);
    };
    const onInputChange = (event) => {
        const target = event.target;
        const query = target.value.toLowerCase();
        selectedOwner = target.value;
        if (query === '') {
            filteredOwners = [...allOwners];
        }
        else {
            filteredOwners = allOwners.filter(owner =>
                owner.owner.toLowerCase().includes(query) ||
                (owner.displayName || '').toLowerCase().includes(query));
        }
        updateDropdown();
        showDropdown();
        updateButtonState();
    };
    const onInputFocus = () => {
        filteredOwners = [...allOwners];
        updateDropdown();
        showDropdown();
    };
    const onInputBlur = () => {
        // Delay hiding to allow for dropdown clicks
        setTimeout(() => {
            hideDropdown();
        }, 150);
    };
    const onInputKeydown = (event) => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            showDropdown();
            const items = codeOwnerDropdown?.querySelectorAll('.dropdown-item:not(.loading):not(.no-results)');
            navigateDropdown(items, event.key === 'ArrowDown' ? 1 : -1);
        }
        else if (event.key === 'Enter') {
            event.preventDefault();

            // If dropdown is closed and we have a selected owner, trigger search
            if (!isDropdownOpen && selectedOwner.trim()) {
                searchByCodeOwner();
                return;
            }

            // Handle dropdown selection
            const selected = codeOwnerDropdown?.querySelector('.dropdown-item.selected');
            if (selected) {
                // If there's a selected item, use its data-owner (fallback to text)
                const selectedDataOwner = selected.getAttribute('data-owner');
                selectOwner(selectedDataOwner || selected.textContent || '');
            } else {
                // If no item is selected, select the first available item
                const firstItem = codeOwnerDropdown?.querySelector('.dropdown-item:not(.loading):not(.no-results)');
                if (firstItem) {
                    const firstDataOwner = firstItem.getAttribute('data-owner');
                    selectOwner(firstDataOwner || firstItem.textContent || '');
                }
            }
        }
        else if (event.key === 'Escape') {
            hideDropdown();
            codeOwnerInput?.blur();
        }
    };
    const onDropdownToggle = () => {
        if (isDropdownOpen) {
            hideDropdown();
        }
        else {
            filteredOwners = [...allOwners];
            updateDropdown();
            showDropdown();
            codeOwnerInput?.focus();
        }
    };
    const onDocumentClick = (event) => {
        const target = event.target;
        const dropdown = document.querySelector('.searchable-dropdown');
        if (dropdown && !dropdown.contains(target)) {
            hideDropdown();
        }
    };
    const navigateDropdown = (items, direction) => {
        if (!items || items.length === 0)
            return;
        const currentSelected = codeOwnerDropdown?.querySelector('.dropdown-item.selected');
        let currentIndex = -1;
        if (currentSelected) {
            currentIndex = Array.from(items).indexOf(currentSelected);
            currentSelected.classList.remove('selected');
            currentSelected.setAttribute('aria-selected', 'false');
        }
        let newIndex = currentIndex + direction;
        if (newIndex < 0)
            newIndex = items.length - 1;
        if (newIndex >= items.length)
            newIndex = 0;
        const nextItem = items[newIndex];
        if (nextItem) {
            nextItem.classList.add('selected');
            nextItem.setAttribute('aria-selected', 'true');
            if (nextItem.id) {
                codeOwnerInput?.setAttribute('aria-activedescendant', nextItem.id);
            }
            nextItem.scrollIntoView({ block: 'nearest' });
        }
    };
    const showDropdown = () => {
        if (codeOwnerDropdown) {
            codeOwnerDropdown.classList.remove('hidden');
            isDropdownOpen = true;
            codeOwnerInput?.setAttribute('aria-expanded', 'true');
            dropdownToggle?.setAttribute('aria-expanded', 'true');
        }
    };
    const hideDropdown = () => {
        if (codeOwnerDropdown) {
            codeOwnerDropdown.classList.add('hidden');
            isDropdownOpen = false;
            codeOwnerInput?.setAttribute('aria-expanded', 'false');
            codeOwnerInput?.removeAttribute('aria-activedescendant');
            dropdownToggle?.setAttribute('aria-expanded', 'false');
        }
    };
    const updateDropdown = () => {
        if (!codeOwnerDropdown)
            return;
        codeOwnerInput?.removeAttribute('aria-activedescendant');
        if (filteredOwners.length === 0) {
            codeOwnerDropdown.innerHTML = '<div class="dropdown-item loading">No owners found</div>';
            if (isDropdownOpen) {
                announceStatus('No owners found');
            }
            return;
        }
        const html = filteredOwners.map((owner, index) => renderOwnerDropdownItem(owner, index)).join('');
        codeOwnerDropdown.innerHTML = html;
        // Add click handlers to items
        const items = codeOwnerDropdown.querySelectorAll('.dropdown-item');
        items.forEach(item => {
            item.addEventListener('click', () => {
                const owner = item.getAttribute('data-owner');
                if (owner) {
                    selectOwner(owner);
                }
            });
        });
    };

    const renderOwnerDropdownItem = (ownerInfo, index) => {
        const optionId = `codeOwnerOption-${index}`;
        const owner = ownerInfo.owner;
        const specialLabel = formatSpecialOwnerLabel(owner);
        if (specialLabel) {
            return `<div id="${optionId}" class="dropdown-item dropdown-item--special" role="option" aria-selected="false" data-owner="${escapeHtml(owner)}">${escapeHtml(specialLabel)}</div>`;
        }
        const teamInfo = parseTeamOwner(owner);
        if (!teamInfo) {
            const primaryLabel = owner.startsWith('@') ? owner.slice(1) : owner;
            const displayName = ownerInfo.displayName || 'unknown';
            return `<div id="${optionId}" class="dropdown-item dropdown-item--user" role="option" aria-selected="false" aria-label="${escapeHtml(primaryLabel)} (${escapeHtml(displayName)})" data-owner="${escapeHtml(owner)}">
                <div class="dropdown-item-primary">${escapeHtml(primaryLabel)}</div>
                <div class="dropdown-item-secondary">
                    <svg class="user-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                        <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"></path>
                    </svg>
                    <span class="dropdown-item-secondary-text">${escapeHtml(displayName)}</span>
                </div>
            </div>`;
        }
        return `<div id="${optionId}" class="dropdown-item dropdown-item--team" role="option" aria-selected="false" aria-label="${escapeHtml(owner)}" data-owner="${escapeHtml(owner)}">
            <div class="dropdown-item-primary">${escapeHtml(teamInfo.teamName)}</div>
            <div class="dropdown-item-secondary">
                <svg class="team-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                    <path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5s-3 1.34-3 3 1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5C15 14.17 10.33 13 8 13zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"></path>
                </svg>
                <span class="dropdown-item-secondary-text">${escapeHtml(teamInfo.orgName)}</span>
            </div>
        </div>`;
    };

    const formatSpecialOwnerLabel = (owner) => {
        if (owner === 'Unowned') return 'Unowned';
        if (owner === 'Owned by all') return 'Owned by all';
        return null;
    };

    const parseTeamOwner = (owner) => {
        // GitHub team owners commonly look like: @org-name/team-name
        const match = /^@([^/\s]+)\/([^/\s]+)$/.exec(owner);
        if (!match) return null;
        return {
            orgName: match[1],
            teamName: match[2],
        };
    };
    const selectOwner = (owner) => {
        selectedOwner = owner;
        if (codeOwnerInput) {
            codeOwnerInput.value = owner;
        }
        hideDropdown();
        updateButtonState();
    };
    const escapeHtml = (text) => {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    };
    const updateButtonState = () => {
        if (!searchByOwnerBtn) return;

        const hasSelection = selectedOwner && selectedOwner.trim() !== '';

        if (hasSelection && hasCodeOwnersFile) {
            searchByOwnerBtn.disabled = false;
            searchByOwnerBtn.classList.remove('disabled');
        } else {
            searchByOwnerBtn.disabled = true;
            searchByOwnerBtn.classList.add('disabled');
        }
    };
    const searchByCodeOwner = () => {
        if (!selectedOwner.trim()) {
            showError('Please select or enter a code owner');
            return;
        }
        if (!hasCodeOwnersFile) {
            showError('No CODEOWNERS file found in workspace');
            return;
        }
        vscode.postMessage({
            type: 'searchByCodeOwner',
            owner: selectedOwner.trim(),
            hideGitIgnoreFiles: hideGitIgnoreFiles
        });
    };
    const reloadCodeOwners = () => {
        vscode.postMessage({
            type: 'reloadCodeOwners'
        });
    };
    const requestActiveFileInfo = () => {
        vscode.postMessage({
            type: 'getActiveFileInfo'
        });
    };
    const requestCodeOwners = () => {
        vscode.postMessage({
            type: 'getCodeOwners'
        });
    };
    const announceStatus = (message) => {
        if (statusLiveRegion) {
            statusLiveRegion.textContent = message;
        }
    };
    const showError = (message) => {
        console.error('Code Owner Search:', message);
        announceStatus(message);
    };

    const onHideGitIgnoreToggle = (event) => {
        hideGitIgnoreFiles = event.target.checked;
    };

    const addBadgeClickHandlers = () => {
        const badges = fileCodeOwner?.querySelectorAll('.code-owner-badge.clickable');
        badges?.forEach(badge => {
            badge.addEventListener('click', onBadgeClick);
        });
    };

    const onBadgeClick = (event) => {
        const badge = event.target;
        const owner = badge.getAttribute('data-owner');

        if (owner && codeOwnerInput) {
            // Set the selected owner and update the input
            selectedOwner = owner;
            codeOwnerInput.value = owner;

            // Close dropdown if open
            if (isDropdownOpen) {
                hideDropdown();
            }

            // Update button state
            updateButtonState();

            // Automatically apply the owner filters
            searchByCodeOwner();
        }
    };
    const updateActiveFileInfo = (data) => {
        if (!activeFileDisplay || !fileCodeOwner) {
            return;
        }

        if (data.codeOwner && !data.codeOwner.isUnowned && data.codeOwner.owners.length > 0) {
            // Show the active file info section
            activeFileDisplay.classList.remove('hidden');
            // Create clickable owner badges
            const ownerBadges = data.codeOwner.owners.map(ownerInfo => {
                const owner = ownerInfo.owner;
                const label = ownerInfo.displayName
                    ? `${owner} (${ownerInfo.displayName})`
                    : owner;
                return `<button type="button" class="code-owner-badge owned clickable" data-owner="${escapeHtml(owner)}" title="Click to apply ${escapeHtml(owner)} filters" aria-label="Apply filter for ${escapeHtml(label)}">${escapeHtml(label)}</button>`;
            }).join('');
            fileCodeOwner.innerHTML = ownerBadges;

            // Add click handlers to the newly created badges
            addBadgeClickHandlers();
        }
        else {
            // Hide the active file info section
            activeFileDisplay.classList.add('hidden');
        }
    };
    const updateCodeOwners = (data) => {
        hasCodeOwnersFile = data.hasCodeOwnersFile;
        allOwners = data.owners || [];
        filteredOwners = [...allOwners];
        // Add special virtual owners
        if (hasCodeOwnersFile) {
            allOwners.unshift({ owner: 'Unowned' }, { owner: 'Owned by all' });
            filteredOwners = [...allOwners];
        };
        updateDropdown();
        updateButtonState();
    }

    // Message handler
    window.addEventListener('message', (event) => {
        const message = event.data;
        switch (message.type) {
            case 'activeFileInfo':
                updateActiveFileInfo(message);
                break;
            case 'codeOwners':
                updateCodeOwners(message);
                break;
        }
    });
    // Initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initialize);
    }
    else {
        initialize();
    }
})();
