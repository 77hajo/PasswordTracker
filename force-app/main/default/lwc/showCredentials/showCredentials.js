import { LightningElement, api, track } from 'lwc';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import { CloseActionScreenEvent } from 'lightning/actions';
import getCredentials from '@salesforce/apex/CredentialController.getCredentials';
import revealCredentials from '@salesforce/apex/CredentialController.revealCredentials';
import saveCredentials from '@salesforce/apex/CredentialController.saveCredentials';

const VIEW = 'masked';
const REVEALED = 'revealed';
const EDITING = 'editing';

export default class ShowCredentials extends LightningElement {
    @api recordId;

    @track credentials = { username: '', password: '' };
    @track _state = VIEW;
    @track _stateBeforeEdit = VIEW;
    @track isLoading = false;
    @track errorMessage = '';

    get isMasked()   { return this._state === VIEW; }
    get isRevealed() { return this._state === REVEALED; }
    get isEditing()  { return this._state === EDITING; }

    handleReveal() {
        this.isLoading = true;
        this.errorMessage = '';
        revealCredentials({ accountId: this.recordId })
            .then(result => {
                this.credentials = { username: result.username, password: result.password };
                this._state = REVEALED;
            })
            .catch(error => { this.errorMessage = error.body?.message ?? 'An error occurred.'; })
            .finally(() => { this.isLoading = false; });
    }

    handleEdit() {
        this.errorMessage = '';
        this._stateBeforeEdit = this._state;
        if (this._state === VIEW) {
            this.isLoading = true;
            getCredentials({ accountId: this.recordId })
                .then(result => {
                    this.credentials = { username: result.username, password: result.password };
                    this._state = EDITING;
                })
                .catch(error => { this.errorMessage = error.body?.message ?? 'An error occurred.'; })
                .finally(() => { this.isLoading = false; });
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

    handleCancel() {
        this._state = this._stateBeforeEdit;
    }

    handleClose() {
        this.dispatchEvent(new CloseActionScreenEvent());
    }
}
