FROM node:18-alpine
WORKDIR /usr/src/app
COPY package*.json ./
# Pakai mirror agar cepat
RUN npm config set registry https://registry.npmmirror.com
RUN npm install
COPY . .
EXPOSE 8080
CMD ["npm", "start"]
