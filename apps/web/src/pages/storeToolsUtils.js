export const errorText = error => {
    const data = error.response?.data;
    return data && typeof data === 'object' ? String(Object.values(data).flat()[0]) : 'Connection interrupted. Try again.';
};
export const amount = value => 'TSh ' + Number(value).toLocaleString('en-US',{maximumFractionDigits:2});

