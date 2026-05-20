export default defineAppConfig({
  pages: [
    'pages/timeline/index',
    'pages/company/index',
    'pages/search/index',
  ],
  window: {
    backgroundTextStyle: 'dark',
    navigationBarBackgroundColor: '#0f0f1a',
    navigationBarTitleText: '见微知股',
    navigationBarTextStyle: 'white',
    backgroundColor: '#0f0f1a',
  },
  tabBar: {
    color: '#666',
    selectedColor: '#00c853',
    backgroundColor: '#0f0f1a',
    borderStyle: 'black',
    list: [
      {
        pagePath: 'pages/timeline/index',
        text: '时间线',
        iconPath: 'assets/icons/timeline.png',
        selectedIconPath: 'assets/icons/timeline_active.png',
      },
      {
        pagePath: 'pages/search/index',
        text: '搜索',
        iconPath: 'assets/icons/search.png',
        selectedIconPath: 'assets/icons/search_active.png',
      },
    ],
  },
});
