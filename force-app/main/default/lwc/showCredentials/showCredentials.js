import { LightningElement, api, track } from 'lwc';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import { CloseActionScreenEvent } from 'lightning/actions';
import revealCredentials from '@salesforce/apex/CredentialController.revealCredentials';
import saveCredentials from '@salesforce/apex/CredentialController.saveCredentials';

const VIEW = 'masked';
const REVEALED = 'revealed';
const EDITING = 'editing';

export default class ShowCredentials extends LightningElement {
    @api recordId;

    @track credentials = { username: '', password: '' };
    @track _state = VIEW;
    @track isLoading = false;
    @track errorMessage = '';

    get isMasked()   { return this._state === VIEW; }
    get isRevealed() { return this._state === REVEALED; }
    get isEditing()  { return this._state === EDITING; }

    handleReveal() {
        this._fetchCredentials().then(() => { this._state = REVEALED; });
    }

    handleEdit() {
        if (this._state === VIEW) {
            this._fetchCredentials().then(() => { this._state = EDITING; });
        } else {
            this._state = EDITING;
        }
    }

    handleUsernameChange(event) {
        this.credentials = { ...this.credentials, username: event.target.value };
    }

    handlePasswordChange(event) {
        this.credentials = { ...this.credentials, password: event.target.value };
    }

    handleSave() {
        this.isLoading = true;
        this.errorMessage = '';
        saveCredentials({ accountId: this.recordId, username: this.credentials.username, password: this.credentials.password })
            .then(() => {
                this._state = REVEALED;
                this.dispatchEvent(new ShowToastEvent({ title: 'Success', message: 'Credentials updated.', variant: 'success' }));
            })
            .catch(error => { this.errorMessage = error.body?.message ?? 'An error occurred.'; })
            .finally(() => { this.isLoading = false; });
    }

    handleCancel() { this._state = this.credentials.username ? REVEALED : VIEW; }

    handleClose() { this.dispatchEvent(new CloseActionScreenEvent()); }

    _fetchCredentials() {
        this.isLoading = true;
        this.errorMessage = '';
        return revealCredentials({ accountId: this.recordId })
            .then(result => { this.credentials = { username: result.username, password: result.password }; })
            .catch(error => { this.errorMessage = error.body?.message ?? 'An error occurred.'; })
            .finally(() => { this.isLoading = false; });
    }
}
