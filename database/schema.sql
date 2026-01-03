-- Create database if not exists
CREATE DATABASE IF NOT EXISTS falconmail_service;
USE falconmail_service;

-- Email Accounts Table
CREATE TABLE IF NOT EXISTS email_accounts (
  id INT PRIMARY KEY AUTO_INCREMENT,
  
  user_id VARCHAR(50) NOT NULL,
  branch_id VARCHAR(50),
  
  email_address VARCHAR(255) NOT NULL UNIQUE,
  provider ENUM('gmail', 'outlook') NOT NULL,
  
  access_token TEXT,
  refresh_token TEXT,
  token_expires_at TIMESTAMP NULL,
  
  provider_account_id VARCHAR(255),
  
  sync_status ENUM('active', 'paused', 'error', 'disconnected') DEFAULT 'active',
  last_sync_at TIMESTAMP NULL,
  sync_cursor VARCHAR(255),
  
  webhook_id VARCHAR(255) NULL,
  webhook_expires_at TIMESTAMP NULL,
  
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  INDEX idx_user_id (user_id),
  INDEX idx_email_address (email_address),
  INDEX idx_sync_status (sync_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Emails Table
CREATE TABLE IF NOT EXISTS emails (
  id VARCHAR(100) PRIMARY KEY,
  
  email_account_id INT NOT NULL,
  
  thread_id VARCHAR(100),
  in_reply_to VARCHAR(100),
  
  subject VARCHAR(500),
  from_address VARCHAR(255) NOT NULL,
  from_name VARCHAR(255),
  
  to_addresses JSON,
  cc_addresses JSON,
  bcc_addresses JSON,
  
  body_text TEXT,
  body_html LONGTEXT,
  snippet VARCHAR(500),
  
  email_date TIMESTAMP NOT NULL,
  direction ENUM('inbound', 'outbound') NOT NULL,
  status ENUM('unread', 'read', 'replied', 'forwarded', 'archived') DEFAULT 'unread',
  
  is_starred BOOLEAN DEFAULT FALSE,
  has_attachments BOOLEAN DEFAULT FALSE,
  
  lead_id INT NULL,
  contact_id INT NULL,
  linked_by VARCHAR(50),
  linked_at TIMESTAMP NULL,
  
  provider_data JSON,
  labels JSON,
  
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  FOREIGN KEY (email_account_id) REFERENCES email_accounts(id) ON DELETE CASCADE,
  INDEX idx_thread_id (thread_id),
  INDEX idx_email_account_id (email_account_id),
  INDEX idx_lead_id (lead_id),
  INDEX idx_contact_id (contact_id),
  INDEX idx_email_date (email_date),
  INDEX idx_status (status),
  INDEX idx_from_address (from_address),
  FULLTEXT INDEX idx_search (subject, body_text, from_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Email Attachments Table
CREATE TABLE IF NOT EXISTS email_attachments (
  id INT PRIMARY KEY AUTO_INCREMENT,
  
  email_id VARCHAR(100) NOT NULL,
  
  filename VARCHAR(255) NOT NULL,
  content_type VARCHAR(100) NOT NULL,
  size_bytes INT NOT NULL,
  
  storage_type ENUM('local', 's3', 'azure') DEFAULT 'local',
  storage_path VARCHAR(500),
  
  attachment_id VARCHAR(255),
  
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  FOREIGN KEY (email_id) REFERENCES emails(id) ON DELETE CASCADE,
  INDEX idx_email_id (email_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Sync Logs Table
CREATE TABLE IF NOT EXISTS sync_logs (
  id INT PRIMARY KEY AUTO_INCREMENT,
  
  email_account_id INT NOT NULL,
  
  sync_type ENUM('full', 'incremental', 'webhook') NOT NULL,
  status ENUM('started', 'completed', 'failed') NOT NULL,
  
  emails_fetched INT DEFAULT 0,
  emails_created INT DEFAULT 0,
  emails_updated INT DEFAULT 0,
  error_message TEXT NULL,
  
  started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMP NULL,
  duration_ms INT,
  
  FOREIGN KEY (email_account_id) REFERENCES email_accounts(id) ON DELETE CASCADE,
  INDEX idx_email_account_id (email_account_id),
  INDEX idx_started_at (started_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
