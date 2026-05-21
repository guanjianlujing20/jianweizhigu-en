"""获取北交所公司列表并输出为 CSV"""
import akshare as ak

df = ak.stock_info_a_code_name()
bj = df[df['code'].str.match(r'^(8|92)')]
print(f"code,name")
for _, r in bj.iterrows():
    print(f"{r['code']},{r['name']}")
print(f"---TOTAL:{len(bj)}", file=__import__('sys').stderr)
