# 使用 Node.js 官方镜像作为基础镜像
FROM node:16-alpine

# 创建工作目录
WORKDIR /app

# 复制 package.json 和 package-lock.json
COPY package*.json ./

# 安装项目依赖
RUN npm install

# 复制所有源文件
COPY . .

# 暴露端口 3000
EXPOSE 3000

# 启动服务器
CMD ["npm", "start"]