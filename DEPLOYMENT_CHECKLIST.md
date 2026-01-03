# Deployment Checklist

## Pre-Production Checklist

### Security ✓

- [ ] Generate secure encryption key (32 bytes)

openssl rand -hex 32

- [ ] Update ENCRYPTION_KEY in production .env
- [ ] Generate secure CRM_JWT_SECRET
- [ ] Never commit .env file to git
- [ ] Use HTTPS in production (update redirect URIs)
- [ ] Review and restrict database user permissions
- [ ] Enable MySQL SSL connections

### Google Cloud Console ✓

- [ ] Create production OAuth credentials
- [ ] Update redirect URI to production domain:

https://your-domain.com/api/oauth/gmail/callback

- [ ] Move OAuth app from "Testing" to "Production"
- [ ] Remove test user restrictions
- [ ] Setup quota monitoring
- [ ] Enable billing (if needed for higher limits)

### Database ✓

- [ ] Create production database
- [ ] Run schema migration
- [ ] Setup database backups (daily recommended)
- [ ] Configure connection pooling limits
- [ ] Setup monitoring for database performance

### Environment Variables ✓


NODE_ENV=production
PORT=4000
CRM_FRONTEND_URL=https://your-crm-domain.com

DB_HOST=your-db-host
DB_PORT=3306
DB_NAME=falconmail_service
DB_USER=falcon_user
DB_PASSWORD=strong-password-here

ENCRYPTION_KEY=your-32-byte-hex-key
CRM_JWT_SECRET=your-jwt-secret

GMAIL_CLIENT_ID=production-client-id.apps.googleusercontent.com
GMAIL_CLIENT_SECRET=production-client-secret
GMAIL_REDIRECT_URI=https://your-domain.com/api/oauth/gmail/callback


### Server Setup ✓

- [ ] Install Node.js 20+
- [ ] Install PM2 for process management

npm install -g pm2

- [ ] Build the project

npm run build

- [ ] Test production build locally
- [ ] Setup Nginx reverse proxy with SSL
- [ ] Configure firewall rules (allow 80, 443)
- [ ] Setup log rotation
- [ ] Configure auto-restart on server reboot

pm2 startup
pm2 save


### Monitoring & Logging ✓

- [ ] Setup PM2 logging

pm2 install pm2-logrotate

- [ ] Configure log retention policy
- [ ] Setup health check monitoring
- [ ] Configure alerts for errors
- [ ] Setup database query monitoring
- [ ] Track API response times

### Testing ✓

- [ ] Test OAuth flow with production credentials
- [ ] Test email sending
- [ ] Test email fetching
- [ ] Load testing (concurrent users)
- [ ] Test error handling
- [ ] Test token refresh mechanism
- [ ] Verify encryption/decryption works

## Production Deployment Steps

### 1. Server Preparation


# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js 20
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install MySQL
sudo apt-get install mysql-server

# Install PM2
sudo npm install -g pm2

# Install Nginx
sudo apt-get install nginx


### 2. Application Deployment


# Clone repository
git clone https://github.com/your-org/falconmail-service.git
cd falconmail-service

# Install dependencies
npm install

# Setup environment
cp .env.example .env
nano .env  # Update with production values

# Build project
npm run build

# Setup database
./setup-database.sh


### 3. Start Application


# Start with PM2
pm2 start dist/index.js --name falcon-email-service

# Configure auto-restart
pm2 startup
pm2 save

# Monitor
pm2 logs falcon-email-service
pm2 monit


### 4. Nginx Configuration


# Create config
sudo nano /etc/nginx/sites-available/falcon-email


Add:

server {
    listen 80;
    server_name email-api.your-domain.com;

    location / {
        proxy_pass http://localhost:4000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}


# Enable site
sudo ln -s /etc/nginx/sites-available/falcon-email /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx


### 5. SSL Setup


# Install Certbot
sudo apt-get install certbot python3-certbot-nginx

# Get SSL certificate
sudo certbot --nginx -d email-api.your-domain.com

# Auto-renewal is configured automatically


### 6. Verify Deployment


# Test health endpoint
curl https://email-api.your-domain.com/api/health

# Test OAuth URL generation
curl "https://email-api.your-domain.com/api/oauth/gmail/connect?userId=test"


## Post-Deployment

### Monitoring


# Check PM2 status
pm2 status

# View logs
pm2 logs falcon-email-service --lines 100

# Monitor resources
pm2 monit

# Check Nginx logs
sudo tail -f /var/log/nginx/access.log
sudo tail -f /var/log/nginx/error.log


### Database Maintenance


# Backup database (daily)
mysqldump -u root -p falconmail_service > backup_$(date +%Y%m%d).sql

# Setup automated backups
crontab -e


Add:

0 2 * * * mysqldump -u root -p'password' falconmail_service > /backups/falcon_$(date +\%Y\%m\%d).sql
0 3 * * * find /backups -name "falcon_*.sql" -mtime +7 -delete


### Updates & Maintenance


# Pull latest code
git pull

# Install dependencies
npm install

# Rebuild
npm run build

# Restart service
pm2 restart falcon-email-service


## Performance Optimization

### Database Optimization

- [ ] Add indexes on frequently queried columns
- [ ] Configure MySQL query cache
- [ ] Monitor slow queries
- [ ] Optimize connection pool size

### Application Optimization

- [ ] Enable compression in Nginx
- [ ] Configure rate limiting
- [ ] Implement caching (Redis)
- [ ] Optimize email sync frequency

### Nginx Optimization


# In /etc/nginx/nginx.conf
gzip on;
gzip_types text/plain text/css application/json application/javascript;
client_max_body_size 10M;


## Troubleshooting

### Service won't start
- Check PM2 logs: pm2 logs falcon-email-service
- Verify .env file exists and is correct
- Check port 4000 is not in use: sudo lsof -i :4000

### Database connection fails
- Verify MySQL is running: sudo systemctl status mysql
- Check credentials in .env
- Test connection: mysql -u falcon_user -p

### OAuth redirect fails
- Verify production redirect URI in Google Cloud Console
- Check GMAIL_REDIRECT_URI in .env matches
- Ensure SSL certificate is valid

### High memory usage
- Check PM2 status: pm2 status
- Restart service: pm2 restart falcon-email-service
- Monitor: pm2 monit

## Security Audit

- [ ] Review all environment variables
- [ ] Check database user permissions
- [ ] Verify SSL certificate is valid
- [ ] Test rate limiting
- [ ] Review error messages (no sensitive data exposed)
- [ ] Audit npm dependencies: npm audit
- [ ] Enable MySQL binary logging
- [ ] Setup fail2ban for SSH protection

## Backup & Recovery

### Backup Strategy
- Database: Daily at 2 AM
- Application code: Git repository
- Environment files: Secure off-site storage
- Logs: 7-day retention

### Recovery Process
1. Restore database from backup
2. Pull latest code from git
3. Restore .env file
4. Run npm install && npm run build
5. Restart PM2 service

## Contacts & Support

- Server Admin: [email]
- Database Admin: [email]
- Developer: [email]
- Emergency: [phone]
