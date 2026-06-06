public with sharing class CredentialController {

    @AuraEnabled
    public static Map<String, String> getCredentials(Id accountId) {
        Account acc = [
            SELECT Username__c, Password__c
            FROM Account
            WHERE Id = :accountId
            WITH SECURITY_ENFORCED
            LIMIT 1
        ];
        return new Map<String, String>{
            'username' => acc.Username__c != null ? acc.Username__c : '',
            'password' => acc.Password__c != null ? acc.Password__c : ''
        };
    }

    @AuraEnabled
    public static Map<String, String> revealCredentials(Id accountId) {
        Account acc = [
            SELECT Username__c, Password__c
            FROM Account
            WHERE Id = :accountId
            WITH SECURITY_ENFORCED
            LIMIT 1
        ];

        insert new PasswordAuditLog__c(
            Account__c = accountId,
            Action__c  = 'Revealed Credentials'
        );

        return new Map<String, String>{
            'username' => acc.Username__c != null ? acc.Username__c : '',
            'password' => acc.Password__c != null ? acc.Password__c : ''
        };
    }

    @AuraEnabled
    public static void saveCredentials(Id accountId, String username, String password) {
        update new Account(
            Id          = accountId,
            Username__c = username,
            Password__c = password
        );

        insert new PasswordAuditLog__c(
            Account__c = accountId,
            Action__c  = 'Changed Credentials'
        );
    }
}
